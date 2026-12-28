import { button, element, json } from "../utils/dom.js";

import { views } from "./index.js";
import { renderDocuments } from "./documents.js";

export function renderCorpus(container, corpus) {
    const { data, configuration } = corpus;
    corpus.section ??= "Overview";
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
    const nav = element("nav", null, "corpus-nav");
    nav.setAttribute("aria-label", "Corpus views");
    const panel = element("section", null, "corpus-panel");
    container.append(nav, panel);

    function show(section) {
        corpus.section = section;
        for (const tab of nav.children) {
            tab.setAttribute("aria-pressed", tab.textContent === section);
        }
        panel.replaceChildren();
        if (section === "Documents") {
            renderDocuments(panel, corpus);
        } else if (section === "Data") {
            views.Data(panel, data, configuration);
        } else {
            const summary = metrics.summary;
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
    }

    for (const section of ["Overview", "Documents", "Data"]) {
        nav.append(button(section, () => show(section)));
    }
    show(corpus.section);
}
