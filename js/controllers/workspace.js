import { state, createAnalysis, closeAnalysis } from "../state.js";
import { $, button, element } from "../utils/dom.js";
import { connect, analyze } from "../api.js";
import { views } from "../views/index.js";

const fields = { text: "#text", metadata: "#metadata", configId: "#configuration", profile: "#profile" };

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
        const close = button("×", () => {
            closeAnalysis(item);
            render();
        });
        close.setAttribute("aria-label", "Close " + item.name);
        group.append(select, close);
        tabs.append(group);
    }
    const add = button("+", () => {
        createAnalysis();
        render();
        $("#text").focus();
    }, "new");
    add.setAttribute("aria-label", "New analysis");
    tabs.append(add);
    const active = tabs.querySelector(".active");
    if (active) tabs.scrollLeft = active.offsetLeft - tabs.offsetLeft;
}

function renderView() {
    const item = state.active;
    $("#results").hidden = !item.result;
    if (!item.result) return;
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

function updateForm() {
    const item = state.active;
    const selected = state.configurations.find(c => c.id === item.configId);
    $("#description").textContent = selected?.description || "";
    $("#count").textContent = (item.text.match(/\S+/gu) || []).length +
        " words · " + Array.from(item.text).length + " characters";
    $("#run").disabled = !item.request && (!selected || !item.text.trim());
    $("#run").textContent = item.request ? "Cancel analysis" : "Analyse text";
    $("#message").textContent = item.message;
    for (const selector of [...Object.values(fields), "#upload"]) {
        $(selector).disabled = Boolean(item.request);
    }
}

function render() {
    const item = state.active;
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
    $("#extra").hidden = !item.expanded;
    $("#details").setAttribute("aria-expanded", Boolean(item.expanded));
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
    const configuration = state.configurations.find(c => c.id === item.configId);
    if (!configuration || !item.text.trim()) return;
    let metadata;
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
    item.request = new AbortController();
    item.message = "Analysing text… The first request may take longer while models load.";
    item.result = null;
    render();
    try {
        const data = await analyze({
            config_id: item.configId, text: item.text, metadata, output_profile: item.profile,
        }, item.request.signal);
        if (!Array.isArray(data.annotations) || !Array.isArray(data.relations) || typeof data.text !== "string") {
            throw new Error("Unexpected document format.");
        }
        item.result = { data, configuration, profile: item.profile };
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
    if (item.result) {
        item.result = null;
        renderView();
    }
    updateForm();
}

export async function index() {
    const template = await fetch("./templates/workspace.html");
    if (!template.ok) throw new Error("Workspace template unavailable");
    $("#app").innerHTML = await template.text();
    createAnalysis();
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
            if (item !== state.active || item.request) return;
            $("#text").value = text;
            edit(item, "text", $("#text").value);
            item.name = file.name;
            renderTabs();
        } catch { $("#message").textContent = "Could not read the file."; }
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
        } catch { $("#message").textContent = "Could not open the local example."; }
    };
    render();
    await reconnect();
}
