import { button, element, json } from "../../utils/dom.js";
import { bar, share } from "../../components/metric-bars.js";
import { rankingTable } from "../../components/ranking-table.js";

const decimal = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });
const nameOf = item => item.display || item.label || item.canonical;

function inspector(item, documents) {
    const aside = element("aside", null, "salience-inspector");
    aside.setAttribute("aria-live", "polite");
    aside.append(element("h3", "Inspector"));
    if (!item) {
        aside.append(element("p", "Select a concept to inspect its properties."));
        return aside;
    }
    const list = element("dl");
    for (const [label, value] of [
        ["Layer", item.layer], ["Label", item.label], ["TF", item.tf],
        ["DF", item.df + " of " + documents + " (" + share(item.df, documents) + ")"],
        ["IDF", decimal.format(item.idf)], ["Score", decimal.format(item.score)],
    ]) {
        list.append(element("dt", label), element("dd", value));
    }
    aside.append(element("strong", nameOf(item)), list,
        element("small", "Canonical identifier"), element("code", item.canonical));
    return aside;
}

export function renderSalience(panel, corpus) {
    const data = corpus.data.metrics?.salience;
    if (!Array.isArray(data?.items)) {
        panel.append(element("p", "Salience is unavailable for this analysis."));
        return;
    }
    const { items, documents } = data;
    const state = corpus.navigation.salience ??= {
        query: "", layer: "", selected: null, sort: {},
    };
    const root = element("div", null, "corpus-overview salience");
    const filters = element("div", null, "salience-filters");
    const search = element("input");
    search.type = "search";
    search.placeholder = "Search by concept, label or identifier";
    search.value = state.query;
    search.setAttribute("aria-label", search.placeholder);
    const layer = element("select");
    layer.setAttribute("aria-label", "Filter by layer");
    for (const key of ["", ...new Set(items.map(item => item.layer))]) {
        const option = element("option", key || "All layers");
        option.value = key;
        layer.append(option);
    }
    layer.value = state.layer;
    const reset = button("Clear filters", () => {
        search.value = layer.value = "";
        filter();
        search.focus();
    });
    filters.append(search, layer, reset);
    const status = element("small");
    status.setAttribute("role", "status");
    const results = element("div", null, "salience-results");
    const raw = element("details");
    raw.append(element("summary", "Raw salience (JSON)"));
    raw.ontoggle = () => {
        if (raw.open && !raw.querySelector("pre")) raw.append(json(data));
    };
    root.append(filters, status, results, raw);
    panel.append(root);

    function filter() {
        state.query = search.value;
        state.layer = layer.value;
        const query = state.query.trim().toLowerCase();
        const matches = items.filter(item =>
            (!state.layer || item.layer === state.layer) &&
            [item.display, item.label, item.canonical].some(value =>
                String(value ?? "").toLowerCase().includes(query)));
        status.textContent = matches.length + " of " + items.length +
            " concepts returned by the API · Filters apply to this ranking only.";
        results.replaceChildren();
        if (!matches.length) {
            results.append(element("p", items.length
                ? "No matching concepts. Try clearing the filters."
                : "No concepts were returned for this corpus."));
            return;
        }

        const top = [...matches].sort((a, b) => b.score - a.score).slice(0, 10);
        if (!matches.includes(state.selected)) state.selected = top[0];
        const split = element("div", null, "salience-split");
        const chart = element("section");
        const detail = element("div");
        const controls = new Map();
        const links = new Map();

        function select(item) {
            state.selected = item;
            for (const [control, entry] of controls) {
                control.setAttribute("aria-pressed", entry === item);
            }
            detail.replaceChildren(inspector(item, documents));
        }

        function concept(item, chartRow = false) {
            if (!chartRow && links.has(item)) return links.get(item);
            const control = button("", () => select(item), chartRow ? "salience-bar" : "salience-link");
            control.append(element("span", nameOf(item)));
            control.title = item.layer + " · " + item.label + " · " + item.canonical;
            control.setAttribute("aria-pressed", state.selected === item);
            if (chartRow) {
                control.append(bar(item.score, top[0].score), element("strong", decimal.format(item.score)));
            }
            controls.set(control, item);
            if (!chartRow) links.set(item, control);
            return control;
        }

        chart.append(element("h3", "Highest scores"));
        for (const item of top) chart.append(concept(item, true));
        detail.append(inspector(state.selected, documents));
        split.append(chart, detail);
        const columns = [
            { key: "display", label: "Concept", render: item => concept(item) },
            { key: "layer", label: "Layer" },
            { key: "label", label: "Label" },
            { key: "tf", label: "TF", numeric: true },
            { key: "df", label: "DF", numeric: true },
            { key: "coverage", field: "df", label: "Coverage", numeric: true, format: n => share(n, documents) },
            { key: "idf", label: "IDF", numeric: true, format: decimal.format },
            { key: "score", label: "Score", numeric: true, format: decimal.format },
        ];
        results.append(split, element("small",
            "TF counts annotations. DF counts documents. Coverage is DF divided by all documents. IDF weights rarer concepts more heavily."),
            rankingTable("Concept ranking", matches, columns, "score", state.sort));
    }

    search.oninput = layer.onchange = filter;
    filter();
}
