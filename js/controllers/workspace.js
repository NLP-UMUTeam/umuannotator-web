import { state, createAnalysis, closeAnalysis, createCorpusResult } from "../state.js";
import { $, button, element } from "../utils/dom.js";
import { renderCorpus } from "../views/corpus.js";
import { connect, analyze, analyzeBatch } from "../api.js";
import { renderDocumentView } from "../components/document-view.js";
import { createFileInput, updateFileControls } from "./file-input.js";

const fields = { text: "#text", metadata: "#metadata", configId: "#configuration", profile: "#profile" };

let fileInput;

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
    renderDocumentView($("#views"), $("#view"), data, configuration,
        item.view, name => { item.view = name; }, "active");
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
    for (const selector of [...Object.values(fields), "#textMode", "#filesMode"]) {
        $(selector).disabled = Boolean(item.request);
    }
    updateFileControls(item);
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
    if (batch) fileInput.renderFiles(item);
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
            item.corpus = createCorpusResult(data, configuration, item.profile);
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
    for (const mode of ["text", "files"]) {
        $("#" + mode + "Mode").onclick = () => {
            state.active.message = "";
            state.active.mode = mode;
            render();
        };
    }
}

export async function index() {
    const template = await fetch("./templates/workspace.html");
    if (!template.ok) throw new Error("Workspace template unavailable");
    $("#app").innerHTML = await template.text();
    createAnalysis();
    fileInput = createFileInput(() => {
        updateForm();
        renderView();
    }, (item, text, filename) => {
        edit(item, "text", text);
        item.name = filename;
        renderTabs();
    });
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
