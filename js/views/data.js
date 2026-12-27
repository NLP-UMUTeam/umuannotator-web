import { element, json, button } from "../utils/dom.js";

export function data(root, documentData, configuration) {
    const pre = json(documentData);
    const tools = element("div", null, "row");
    const status = element("span");
    tools.append(button("Copy JSON", async () => {
        try {
            await navigator.clipboard.writeText(pre.textContent);
            status.textContent = "Copied";
        } catch {
            const range = document.createRange();
            range.selectNodeContents(pre);
            window.getSelection().removeAllRanges();
            window.getSelection().addRange(range);
            status.textContent = "JSON selected. Use Ctrl+C or ⌘C.";
        }
    }), button("Download JSON", () => {
        const a = element("a");
        a.href = URL.createObjectURL(new Blob([pre.textContent], {type: "application/json"}));
        a.download = configuration.id + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }), status);
    root.append(tools, pre);
}
