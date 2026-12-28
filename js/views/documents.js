import { button, element, table } from "../utils/dom.js";
import { views } from "./index.js";

const pageSize = 10;

export function renderDocuments(root, corpus) {
    const { documents } = corpus.data;
    const count = documents.length;
    if (!count) {
        root.append(element("p", "This corpus contains no documents."));
        return;
    }
    corpus.index ??= 0;
    corpus.documentView ??= "Annotations";
    const list = element("div", null, "document-list");
    const controls = element("div", null, "row spread document-controls");
    const position = element("strong");
    position.setAttribute("aria-live", "polite");
    const previous = button("← Previous", () => select(corpus.index - 1));
    const next = button("Next →", () => select(corpus.index + 1));
    controls.append(previous, position, next);
    const source = element("small");
    const nav = element("nav", null, "document-nav");
    nav.setAttribute("aria-label", "Document views");
    const detail = element("section", null, "document-detail");
    root.append(list, controls, source, nav, detail);

    function show(name) {
        corpus.documentView = name;
        for (const tab of nav.children) tab.setAttribute("aria-pressed", tab.textContent === name);
        detail.replaceChildren();
        views[name](detail, documents[corpus.index], corpus.configuration);
    }

    function select(index, focus = false) {
        if (index < 0 || index >= count) return;
        corpus.index = index;
        previous.disabled = index === 0;
        next.disabled = index === count - 1;
        position.textContent = "Document " + (index + 1) + " of " + count;
        const metadata = documents[index].metadata;
        const upload = metadata?.upload;
        source.textContent = [
            "ID " + (metadata?.doc_id ?? index),
            upload?.filename,
            upload?.original_doc_id != null ? "Original ID " + upload.original_doc_id : "",
        ].filter(Boolean).join(" · ");

        const start = Math.floor(index / pageSize) * pageSize;
        const end = Math.min(start + pageSize, count);
        const rows = documents.slice(start, end).map((doc, offset) => {
            const i = start + offset;
            const preview = doc.text.slice(0, 120).replace(/\s+/gu, " ").trim();
            const open = button((preview || "(Empty text)") + (doc.text.length > 120 ? "…" : ""),
                () => select(i, true), "document-preview");
            open.setAttribute("aria-pressed", i === index);
            return [String(doc.metadata?.doc_id ?? i), open, doc.annotations.length, doc.relations.length];
        });
        const grid = table(["ID", "Text", "Annotations", "Relations"], rows);
        list.replaceChildren(grid);
        const active = grid.querySelector('[aria-pressed="true"]');
        if (active) {
            const delta = active.getBoundingClientRect().top - grid.getBoundingClientRect().top;
            grid.scrollTop = Math.max(0, delta - grid.clientHeight / 2);
        }
        if (count > pageSize) {
            const pages = element("div", null, "row spread");
            const back = button("Previous page", () => select(start - pageSize, true));
            const forward = button("Next page", () => select(end, true));
            back.disabled = start === 0;
            forward.disabled = end === count;
            pages.append(back, element("small", (start + 1) + "–" + end + " of " + count), forward);
            list.append(pages);
        }
        show(corpus.documentView);
        if (focus) {
            position.tabIndex = -1;
            position.focus({preventScroll: true});
            controls.scrollIntoView({block: "nearest"});
        }
    }

    for (const name of Object.keys(views)) nav.append(button(name, () => show(name)));
    select(corpus.index);
}
