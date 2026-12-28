import { button, element, json } from "../utils/dom.js";
import { rankingTable } from "../components/ranking-table.js";
import { bar } from "../components/metric-bars.js";

const decimal = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });
const number = value => Number.isFinite(value) ? decimal.format(value) : "—";

function concepts(document) {
    const rows = new Map();
    function get(uri) {
        if (!rows.has(uri)) {
            rows.set(uri, {
                uri, name: uri.split(/[#/]/).pop() || uri,
                annotations: [], spans: new Set(), origin: "Inherited",
            });
        }
        return rows.get(uri);
    }

    for (const annotation of document.annotations) {
        const meta = annotation.metadata;
        if (!meta?.concept_uri) continue;
        const row = get(meta.concept_uri);
        row.name = meta.concept_name || annotation.label || row.name;
        row.origin = "Explicit";
        row.annotations.push(annotation);
        row.spans.add(annotation.start + ":" + annotation.end);
        // Each rule can repeat the same concept-level score. Never sum it here.
        if (Number.isFinite(meta.tfidf) && row.tfidf === undefined) {
            row.tfidf = meta.tfidf;
            row.tf = meta.tf;
            row.df = meta.df;
            row.idf = meta.idf;
        }
    }
    for (const [uri, score] of Object.entries(document.metadata?.tfidf_extended ?? {})) {
        if (Number.isFinite(score)) get(uri).extended = score;
    }
    return [...rows.values()].filter(row => row.tfidf !== undefined || row.extended !== undefined)
        .sort((a, b) => (b.extended ?? b.tfidf) - (a.extended ?? a.tfidf));
}

function originBadge(row) {
    return element("span", row.origin, "dm-badge dm-" + row.origin.toLowerCase());
}

function disclosure(title, value) {
    const details = element("details");
    details.append(element("summary", title));
    details.ontoggle = () => {
        if (details.open && !details.querySelector("pre")) details.append(json(value));
    };
    return details;
}

function inspect(panel, row) {
    const title = element("div", null, "dm-heading");
    title.append(element("strong", row.name), originBadge(row));
    panel.replaceChildren(element("h3", "Inspector"), title, element("code", row.uri));
    const list = element("dl");
    for (const [key, value] of [
        ["TF-IDF", row.tfidf], ["Extended TF-IDF", row.extended],
        ["Text mentions", row.spans.size], ["Annotations", row.annotations.length],
    ]) {
        list.append(element("dt", key), element("dd", number(value)));
    }
    panel.append(list);
    if (row.annotations.length) {
        const rules = new Set(row.annotations.map(a => a.metadata.match_source).filter(Boolean));
        if (rules.size) panel.append(element("p", "Matched by " + [...rules].join(", ")));
        panel.append(disclosure("Annotation metadata", row.annotations));
    } else {
        panel.append(element("p", "This concept appears only in the extended ranking."));
    }
}

export function renderMetrics(panel, document) {
    const rows = concepts(document);
    if (!rows.length) {
        panel.append(element("p", "No concept scores for this document. Use the Full output profile and a configuration with TF-IDF enabled."));
        return;
    }
    const root = element("div", null, "corpus-overview document-metrics");
    const standard = rows.filter(row => row.tfidf !== undefined);
    const extended = rows.filter(row => row.extended !== undefined);
    const heading = element("div", null, "dm-heading");
    const filter = element("label");
    const inherited = element("input");
    inherited.type = "checkbox";
    filter.append(inherited, element("span", "Inherited only"));
    heading.append(element("h3", "Concept scores"));
    if (extended.length) heading.append(filter);
    const content = element("div", null, "dm-content");
    const original = {
        annotations: document.annotations.filter(a => Number.isFinite(a.metadata?.tfidf)),
        tfidf_extended: document.metadata?.tfidf_extended,
    };
    root.append(heading, content, disclosure("Raw metrics (JSON)", original));
    panel.append(root);

    const sorts = { standard: {}, extended: {} };
    let selected = rows[0];
    function draw() {
        const visible = inherited.checked ? rows.filter(r => r.origin === "Inherited") : rows;
        content.replaceChildren();
        if (!visible.length) {
            content.append(element("p", "No inherited concepts in this document."));
            return;
        }
        if (!visible.includes(selected)) selected = visible[0];
        const split = element("div", null, "dm-split");
        const chart = element("section");
        const legend = element("div", null, "dm-legend");
        const showStandard = standard.length && !inherited.checked;
        if (showStandard) legend.append(element("span", "TF-IDF", "dm-base"));
        if (extended.length) legend.append(element("span", "Extended TF-IDF", "dm-extended"));
        chart.append(legend);
        const inspector = element("aside");
        inspector.setAttribute("aria-live", "polite");
        const links = new Map();
        function select(row) {
            selected = row;
            for (const [node, entry] of links) node.setAttribute("aria-pressed", entry === row);
            inspect(inspector, row);
        }
        function link(row, className) {
            const node = button(row.name, () => select(row), className);
            node.title = row.uri;
            node.setAttribute("aria-pressed", selected === row);
            links.set(node, row);
            return node;
        }

        const maximum = visible.reduce((max, r) => Math.max(max, r.tfidf ?? 0, r.extended ?? 0), 0);
        const plot = element("div", null, "dm-plot");
        for (const row of visible) {
            const entry = link(row, "dm-row");
            const series = element("span", null, "dm-series");
            for (const [key, label] of [["tfidf", "TF-IDF"], ["extended", "Extended TF-IDF"]]) {
                if (row[key] === undefined) continue;
                const line = element("span");
                line.append(bar(row[key], maximum, key === "extended" ? "var(--dm-teal)" : ""),
                    element("strong", number(row[key])));
                line.setAttribute("aria-label", label + " " + number(row[key]));
                series.append(line);
            }
            entry.append(series);
            plot.append(entry);
        }
        chart.append(plot);
        split.append(chart, inspector);
        content.append(split, element("small",
            "Explicit means the concept was annotated in the text. Its extended score may also include inherited contributions."));
        const tableLink = () => {
            const cache = new Map();
            return { key: "name", label: "Concept", render(row) {
                if (!cache.has(row)) cache.set(row, link(row, "dm-link"));
                return cache.get(row);
            } };
        };
        function score(key, label) {
            return { key, label, numeric: true, format: number };
        }
        if (showStandard) {
            content.append(rankingTable("TF-IDF", standard, [
                tableLink(), score("tf", "TF"), score("df", "DF"), score("idf", "IDF"), score("tfidf", "TF-IDF"),
            ], "tfidf", sorts.standard));
        }
        if (extended.length) {
            content.append(rankingTable("Extended TF-IDF", inherited.checked ? visible : extended, [
                tableLink(), { key: "origin", label: "Origin", render: originBadge }, score("extended", "Extended TF-IDF"),
            ], "extended", sorts.extended));
        }
        select(selected);
    }
    inherited.onchange = draw;
    draw();
}
