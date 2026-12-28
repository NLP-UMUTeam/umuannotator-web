import { state, createAnalysis, closeAnalysis } from "../state.js";
import { $, button, element } from "../utils/dom.js";
import { renderCorpus } from "../views/corpus.js";
import { connect, analyze, analyzeBatch } from "../api.js";
import { views } from "../views/index.js";

const fields = { text: "#text", metadata: "#metadata", configId: "#configuration", profile: "#profile" };

const batchFields = {
    text_mode: "#txtSplit", text_column: "#textColumn", id_column: "#idColumn",
    sep: "#separator", top: "#top",
};

function renderTabs() {
    const tabs = $("#documents");
    tabs.replaceChildren();
    for (const item of state.analyses) {
        const group = element("div", null, item === state.active ? "tab active" : "tab");
        const select = button(item.name + (item.request ? " …" : ""), () => {
            state.active = item;
            render();
        });
        select.setAttribute("aria-pressed", item === state.active);
        const close = button("×", () => { closeAnalysis(item); render(); });
        close.setAttribute("aria-label", "Close " + item.name);
        group.append(select, close);
        tabs.append(group);
    }
    const add = button("+", () => { createAnalysis(); render(); $("#text").focus(); }, "new");
    add.setAttribute("aria-label", "New analysis");
    tabs.append(add);
    const active = tabs.querySelector(".active");
    if (active) tabs.scrollLeft = active.offsetLeft - tabs.offsetLeft;
}

function renderView() {
    const item = state.active;
    if (item.mode === "files") {
        $("#results").hidden = !item.corpus;
        $("#views").hidden = true;
        $("#view").replaceChildren();
        if (!item.corpus) return;
        const { configuration, profile } = item.corpus;
        $("#title").textContent = configuration.name + " · Corpus";
        $("#origin").textContent = "API result · " + profile;
        renderCorpus($("#view"), item.corpus);
        return;
    }
    $("#views").hidden = false;
    $("#results").hidden = !item.result;
    if ($("#results").hidden) return;
    const { data, configuration, local, profile } = item.result;
    $("#title").textContent = configuration.name;
    $("#origin").textContent = (local ? "Local example" : "API result") + " · " + profile;
    $("#views").replaceChildren(...Object.keys(views).map(name => {
        const tab = button(name, () => {
            item.view = name;
            renderView();
            $("#views .active").focus({preventScroll: true});
        }, item.view === name ? "active" : "");
        tab.setAttribute("aria-pressed", name === item.view);
        return tab;
    }));
    $("#view").replaceChildren();
    views[item.view]($("#view"), data, configuration);
}

function filesChanged(item) {
    item.corpus = null;
    item.message = "";
    renderFiles(item);
    updateForm();
    renderView();
}

function renderFiles(item) {
    const names = item.files.map(file => file.name.toLowerCase());
    const csv = names.some(name => name.endsWith(".csv"));
    $("#batchOptions").hidden = !names.length;
    $("#txtField").hidden = !names.some(name => name.endsWith(".txt"));
    $("#sepField").hidden = !csv;
    $("#textField").hidden = $("#idField").hidden = !csv && !names.some(name => name.endsWith(".jsonl"));
    for (const [key, selector] of Object.entries(batchFields)) $(selector).value = item.options[key];
    const list = $("#fileList");
    list.replaceChildren();
    $("#clearFiles").hidden = !item.files.length;
    $("#chooseFiles").textContent = item.files.length ? "+ Add files" : "+ Choose files";
    $("#fileStatus").textContent = item.files.length === 1
        ? "1 file selected" : item.files.length + " files selected";
    item.files.forEach((file, index) => {
        const row = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = file.name + " · " + file.size.toLocaleString("en") + " bytes";
        const remove = button("Remove", () => {
            item.files.splice(index, 1);
            filesChanged(item);
            $("#chooseFiles").focus();
        });
        remove.disabled = Boolean(item.request);
        remove.type = "button";
        remove.setAttribute("aria-label", "Remove " + file.name);
        row.append(label, remove);
        list.append(row);
    });
}

function updateForm() {
    const item = state.active;
    const batch = item.mode === "files";
    const selected = state.configurations.find(c => c.id === item.configId);
    $("#description").textContent = selected?.description || "";
    $("#count").textContent = (item.text.match(/\S+/gu) || []).length + " words · " + Array.from(item.text).length + " characters";
    $("#run").disabled = !item.request && (!selected || (batch ? !item.files.length : !item.text.trim()));
    $("#run").textContent = item.request ? "Cancel analysis" : batch ? "Analyse files" : "Analyse text";
    $("#message").textContent = item.message;
    for (const selector of [...Object.values(fields), "#upload", "#files", "#chooseFiles", "#clearFiles", "#textMode", "#filesMode"]) {
        $(selector).disabled = Boolean(item.request);
    }
    for (const selector of Object.values(batchFields)) {
        $(selector).disabled = !batch || !item.files.length || Boolean(item.request);
    }
    if (batch) {
        $("#text").disabled = true;
        $("#metadata").disabled = true;
    }
}

function render() {
    const item = state.active;
    const batch = item.mode === "files";
    renderTabs();
    $("#connection").textContent = state.status;
    $("#connection").className = state.status === "API connected" ? "online" : "";
    const select = $("#configuration");
    select.replaceChildren(...state.configurations.map(c => new Option(c.name + " · " + c.language, c.id)));
    if (!item.configId) {
        const hint = item.result?.local ? "Spanish News · Local example" : "No configurations available";
        select.add(new Option(hint, ""), 0);
    }
    for (const [field, selector] of Object.entries(fields)) $(selector).value = item[field];
    $("#textMode").setAttribute("aria-pressed", !batch);
    $("#filesMode").setAttribute("aria-pressed", batch);
    $("#textPanel").hidden = batch;
    $("#filesPanel").hidden = !batch;
    $("#metadataField").hidden = batch;
    $("#extra").hidden = !batch && !item.expanded;
    $("#details").setAttribute("aria-expanded", Boolean(item.expanded));
    if (batch) renderFiles(item);
    else $("#fileList").replaceChildren();
    updateForm();
    renderView();
}

async function reconnect() {
    $("#connection").disabled = true;
    $("#connection").textContent = "Connecting…";
    try {
        state.configurations = await connect();
        state.status = "API connected";
        for (const item of state.analyses) {
            if (item.result?.local) {
                item.configId = state.configurations.find(c => c.id === item.result.configuration.id)?.id || "";
            } else if (!state.configurations.some(c => c.id === item.configId)) {
                item.configId = state.configurations[0]?.id || "";
            }
        }
    } catch (error) {
        state.status = "API unavailable · Retry";
        state.configurations = [];
        console.warn(error);
    } finally {
        $("#connection").disabled = false;
        render();
    }
}

async function submit(event) {
    event.preventDefault();
    const item = state.active;
    if (item.request) return item.request.abort();
    const batch = item.mode === "files";
    const configuration = state.configurations.find(c => c.id === item.configId);
    if (!configuration || (batch ? !item.files.length : !item.text.trim())) return;
    let metadata;
    if (!batch) {
        try {
            metadata = JSON.parse(item.metadata.trim() || "{}");
            if (!metadata || Array.isArray(metadata) || typeof metadata !== "object") throw new Error();
        } catch {
            item.message = "Enter metadata as a JSON object.";
            item.expanded = true;
            render();
            $("#metadata").focus();
            return;
        }
    }
    item.request = new AbortController();
    item.message = batch ? "Analysing files…" : "Analysing text… The first request may take longer while models load.";
    if (batch) item.corpus = null;
    else item.result = null;
    render();
    try {
        const options = { config_id: item.configId, output_profile: item.profile };
        const signal = item.request.signal;
        if (batch) {
            const data = await analyzeBatch(item.files, {
                ...options, ...item.options,
                sep: item.options.sep === "tab" ? "\t" : item.options.sep,
                text_column: item.options.text_column.trim() || "text",
                id_column: item.options.id_column.trim() || "id",
            }, signal);
            if (!Array.isArray(data.documents) || !data.metadata || !data.metrics?.summary) {
                throw new Error("Unexpected corpus format.");
            }
            item.corpus = { data, configuration, profile: item.profile };
        } else {
            const data = await analyze({ ...options, text: item.text, metadata }, signal);
            if (!Array.isArray(data.annotations) || !Array.isArray(data.relations) || typeof data.text !== "string") {
                throw new Error("Unexpected document format.");
            }
            item.result = { data, configuration, profile: item.profile };
        }
        item.message = "";
    } catch (error) {
        item.message = error.name === "AbortError" ? "Request cancelled." : error.message;
    } finally {
        item.request = null;
        renderTabs();
        if (state.active === item) render();
    }
}

function edit(item, key, value) {
    item[key] = value;
    item.message = "";
    if (key === "configId" || key === "profile") item.corpus = null;
    item.result = null;
    renderView();
    updateForm();
}

function bindInputModes() {
    for (const [key, selector] of Object.entries(batchFields)) {
        $(selector).oninput = event => {
            const item = state.active;
            item.options[key] = event.target.value;
            item.corpus = null;
            item.message = "";
            renderView();
            updateForm();
        };
    }
    for (const mode of ["text", "files"]) {
        $("#" + mode + "Mode").onclick = () => {
            state.active.message = "";
            state.active.mode = mode;
            render();
        };
    }
    $("#chooseFiles").onclick = () => $("#files").click();
    $("#files").onchange = event => {
        const item = state.active;
        const files = Array.from(event.target.files);
        event.target.value = "";
        const invalid = files.filter(file => !/\.(txt|csv|jsonl)$/i.test(file.name));
        item.files.push(...files.filter(file => !invalid.includes(file)));
        filesChanged(item);
        if (invalid.length) $("#fileStatus").textContent += " · Unsupported files skipped: " + invalid.length;
    };
    $("#clearFiles").onclick = () => {
        state.active.files = [];
        filesChanged(state.active);
        $("#chooseFiles").focus();
    };
}

export async function index() {
    const template = await fetch("./templates/workspace.html");
    if (!template.ok) throw new Error("Workspace template unavailable");
    $("#app").innerHTML = await template.text();
    createAnalysis();
    bindInputModes();
    for (const [key, selector] of Object.entries(fields)) {
        $(selector).oninput = event => edit(state.active, key, event.target.value);
    }
    $("#editor").onsubmit = submit;
    $("#connection").onclick = reconnect;
    $("#details").onclick = () => {
        state.active.expanded = !state.active.expanded;
        $("#extra").hidden = !state.active.expanded;
        $("#details").setAttribute("aria-expanded", state.active.expanded);
    };
    $("#upload").onclick = () => $("#file").click();
    $("#file").onchange = async event => {
        const file = event.target.files[0];
        if (!file) return;
        event.target.value = "";
        const item = state.active;
        try {
            const text = await file.text();
            if (item !== state.active || item.request || item.mode !== "text") return;
            $("#text").value = text;
            edit(item, "text", $("#text").value);
            item.name = file.name;
            renderTabs();
        } catch {
            $("#message").textContent = "Could not read the file.";
        }
    };
    $("#example").onclick = async () => {
        try {
            const response = await fetch("./examples/news.json");
            const result = await response.json();
            const item = createAnalysis();
            item.name = "News example";
            item.configId = state.configurations.find(c => c.id === result.configuration.id)?.id || "";
            item.text = result.data.text;
            item.metadata = JSON.stringify({source: result.data.metadata.source}, null, 2);
            item.result = { ...result, local: true, profile: "full" };
            render();
            $("#results").scrollIntoView();
        } catch {
            $("#message").textContent = "Could not open the local example.";
        }
    };
    render();
    await reconnect();
}
