import { element, json } from "../../utils/dom.js";

export function renderOverview(panel, corpus) {
    const { summary } = corpus.data.metrics;
    panel.append(element("p",
        summary.documents_with_annotations + " documents with annotations · " +
        summary.documents_without_annotations + " without annotations · " +
        Number(summary.annotations_per_document).toLocaleString("en", {maximumFractionDigits: 2}) +
        " annotations per document"));
    const details = element("details");
    details.append(element("summary", "Summary"));
    details.ontoggle = () => {
        if (details.open && !details.querySelector("pre")) details.append(json(summary));
    };
    panel.append(details);
}
