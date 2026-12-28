import { element, json } from "../../utils/dom.js";
import { layers } from "../../components/layers.js";
import { bar, metricBars, share } from "../../components/metric-bars.js";
import { rankingTable } from "../../components/ranking-table.js";

function coverage(summary) {
    const section = element("section", null, "metric-coverage");
    const total = summary.documents;
    const annotated = summary.documents_with_annotations;
    const empty = summary.documents_without_annotations;
    const labels = element("div");
    labels.append(element("span", annotated.toLocaleString("en") + " with annotations"),
        element("span", empty.toLocaleString("en") + " without annotations"));
    const heading = element("div");
    heading.append(element("h3", "Document coverage"), element("strong", share(annotated, total)));
    section.append(heading, bar(annotated, total), labels);
    return section;
}

export function renderOverview(panel, corpus) {
    const { summary } = corpus.data.metrics;
    const root = element("div", null, "corpus-overview");
    const average = element("section", null, "metric-average");
    average.append(element("h3", "Annotations per document"),
        element("strong", summary.annotations_per_document.toLocaleString("en", { maximumFractionDigits: 2 })));
    const intro = element("div", null, "metric-intro");
    intro.append(coverage(summary), average);
    root.append(intro);

    const total = summary.annotations;
    if (total) {
        const { by_layer, by_label, by_layer_label, top_annotations } = summary;
        const annotations = by_layer.map(({ key }) => ({ layer: key }));
        const colors = layers({ annotations }, corpus.configuration);
        const charts = element("div", null, "metric-charts");
        charts.append(metricBars("Annotations by layer", by_layer, total, colors),
            metricBars("Annotations by label", by_label, total));
        const columns = [
            { key: "layer", label: "Layer" },
            { key: "label", label: "Label" },
            { key: "count", label: "Count", numeric: true, format: n => n.toLocaleString("en") },
            { key: "share", label: "Share", numeric: true, format: n => share(n, total) },
        ];
        const rows = items => items.map(item => ({ ...item, share: item.count }));
        root.append(element("small",
            "Percentages use all annotations, including those outside the displayed rankings."),
            charts,
            rankingTable("Annotations by layer and label", rows(by_layer_label), columns, "count"),
            rankingTable("Top annotations", rows(top_annotations),
                [{ key: "text", label: "Text" }, ...columns], "count"));
    } else {
        root.append(element("p", "No annotations found in this corpus."));
    }

    const details = element("details");
    details.append(element("summary", "Raw summary (JSON)"));
    details.ontoggle = () => {
        if (details.open && !details.querySelector("pre")) details.append(json(summary));
    };
    root.append(details);
    panel.append(root);
}
