import { button, element } from "../../utils/dom.js";
import { concordances, sortRows, toCSV } from "../../utils/concordances.js";

const pageSize = 25;

function select(options, current, label) {
    const control = element("select");
    control.setAttribute("aria-label", label);
    for (const [value, text] of options) {
        const option = element("option", text);
        option.value = value;
        control.append(option);
    }
    control.value = current;
    return control;
}

function download(rows) {
    const file = new Blob(["\uFEFF", toCSV(rows)], { type: "text/csv;charset=utf-8" });
    const link = element("a");
    link.href = URL.createObjectURL(file);
    link.download = "concordances.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function renderConcordances(panel, corpus, openDocument) {
    const state = corpus.navigation.kwic ??= {
        query: "", field: "text", sensitive: false, windowSize: 5,
        sort: "index", descending: false, page: 0,
    };
    let rows = [];
    const root = element("section", null, "kwic");
    const search = element("input");
    search.type = "search";
    search.value = state.query;
    search.placeholder = "Enter a word or phrase";
    search.setAttribute("aria-label", "Concordance search");
    const field = select([
        ["text", "Text"], ["label", "Label"], ["layer", "Layer"], ["concept", "Concept name or URI"],
    ], state.field, "Search in");
    const size = select([3, 5, 10, 15, 25].map(n => [n, "± " + n + " words"]),
        state.windowSize, "Context on each side");
    const sensitive = element("input");
    sensitive.type = "checkbox";
    sensitive.checked = state.sensitive;
    const label = element("label");
    label.append(sensitive, element("span", "Case sensitive"));
    const filters = element("div", null, "kwic-filters");
    filters.append(field, search, size, label);
    const status = element("strong");
    status.setAttribute("role", "status");
    const save = button("Export CSV", () => download(rows));
    const toolbar = element("div", null, "kwic-toolbar");
    toolbar.append(status, save);
    const wrap = element("div", null, "table-wrap");
    const grid = element("table");
    grid.setAttribute("aria-label", "Concordances");
    const head = element("thead");
    const header = element("tr");
    const body = element("tbody");
    head.append(header);
    grid.append(head, body);
    wrap.append(grid);
    const pages = element("div", null, "kwic-toolbar");
    const position = element("small");
    const previous = button("Previous", () => { state.page--; draw(); });
    const next = button("Next", () => { state.page++; draw(); });
    pages.append(previous, position, next);
    const hint = element("small");
    root.append(filters, hint, toolbar, wrap, pages);
    panel.append(root);

    const columns = [["index", "Document"], ["leftKey", "Left context"],
        ["match", "Match"], ["right", "Right context"]];
    for (const [key, title] of columns) {
        const th = element("th");
        th.scope = "col";
        th.append(button(title, () => {
            state.descending = key === state.sort && !state.descending;
            state.sort = key;
            state.page = 0;
            order();
        }));
        header.append(th);
    }

    function draw() {
        const start = state.page * pageSize;
        const end = Math.min(start + pageSize, rows.length);
        body.replaceChildren();
        for (const row of rows.slice(start, end)) {
            const tr = element("tr");
            const id = button("ID " + row.id, () => openDocument(row.index), "kwic-id");
            id.title = row.filename || "Open document";
            const doc = element("td");
            doc.append(id);
            const match = element("td");
            const link = button(row.match, () => openDocument(row.index), "kwic-match");
            link.title = "Open document · " + row.start + "–" + row.end;
            match.append(link);
            tr.append(doc, element("td", row.left), match, element("td", row.right));
            body.append(tr);
        }
        pages.hidden = rows.length <= pageSize;
        previous.disabled = !start;
        next.disabled = end >= rows.length;
        position.textContent = (start + 1) + "–" + end + " of " + rows.length;
        wrap.scrollTop = 0;
    }

    function order() {
        columns.forEach(([key], i) => {
            const cell = header.children[i];
            if (state.sort === key) cell.setAttribute("aria-sort", state.descending ? "descending" : "ascending");
            else cell.removeAttribute("aria-sort");
        });
        sortRows(rows, state.sort, state.descending);
        draw();
    }

    function run() {
        const text = state.field === "text";
        search.placeholder = text ? "Enter a word or phrase" : "Enter a label, layer or concept";
        hint.textContent = (text ? "Literal substring search." : "Matching annotations at the same position are grouped.") +
            " Select a match to open its document. Context sorting starts at the nearest word.";
        rows = concordances(corpus.data.documents, state);
        const count = new Set(rows.map(row => row.index)).size;
        status.textContent = !state.query.trim() ? "Enter a search term" :
            rows.length + (rows.length === 1 ? " occurrence" : " occurrences") +
            " in " + count + (count === 1 ? " document" : " documents");
        save.disabled = wrap.hidden = !rows.length;
        order();
    }

    function update() {
        Object.assign(state, { query: search.value, field: field.value, sensitive: sensitive.checked,
            windowSize: Number(size.value), page: 0 });
        run();
    }
    search.oninput = field.onchange = sensitive.onchange = size.onchange = update;
    run();
}
