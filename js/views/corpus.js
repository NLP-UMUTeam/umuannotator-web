import { element, json } from "../utils/dom.js";

export function renderCorpus(container, data) {
    const { metadata, metrics } = data;
    const totals = element("div", null, "corpus-totals");
    for (const [key, label] of Object.entries({
        total_files: "Files", total_documents: "Documents",
        total_annotations: "Annotations", total_relations: "Relations",
    })) {
        const card = element("div");
        card.append(element("small", label), element("strong", metadata[key]));
        totals.append(card);
    }
    container.replaceChildren(totals);
    const summary = metrics.summary;
    container.append(element("p",
        summary.documents_with_annotations + " documents with annotations · " +
        summary.documents_without_annotations + " without annotations · " +
        Number(summary.annotations_per_document).toLocaleString("en", {maximumFractionDigits: 2}) +
        " annotations per document"));
    for (const [label, value] of [["Summary", summary], ["Full response (JSON)", data]]) {
        const section = element("details");
        section.append(element("summary", label));
        section.ontoggle = () => {
            if (section.open && !section.querySelector("pre")) section.append(json(value));
        };
        container.append(section);
    }
}
