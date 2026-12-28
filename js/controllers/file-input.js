import { state } from "../state.js";
import { $, button } from "../utils/dom.js";

const batchFields = {
    text_mode: "#txtSplit", text_column: "#textColumn", id_column: "#idColumn",
    sep: "#separator", top: "#top",
};

export function updateFileControls(item) {
    const batch = item.mode === "files";
    for (const selector of ["#upload", "#files", "#chooseFiles", "#clearFiles"]) {
        $(selector).disabled = Boolean(item.request);
    }
    for (const selector of Object.values(batchFields)) {
        $(selector).disabled = !batch || !item.files.length || Boolean(item.request);
    }
}

export function createFileInput(onChange, onText) {
    function filesChanged(item) {
        item.corpus = null;
        item.message = "";
        renderFiles(item);
        onChange();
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

    for (const [key, selector] of Object.entries(batchFields)) {
        $(selector).oninput = event => {
            const item = state.active;
            item.options[key] = event.target.value;
            item.corpus = null;
            item.message = "";
            onChange();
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
            onText(item, $("#text").value, file.name);
        } catch {
            $("#message").textContent = "Could not read the file.";
        }
    };

    return { renderFiles };
}
