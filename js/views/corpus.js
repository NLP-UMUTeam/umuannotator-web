import { element } from "../utils/dom.js";
import { renderViewTabs } from "../components/view-tabs.js";
import { corpusViews } from "./corpus/index.js";

export function renderCorpus(container, corpus) {
    const { metadata } = corpus.data;
    const { navigation } = corpus;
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

    function openDocument(index) {
        navigation.index = index;
        navigation.documentView = "Annotations";
        navigation.section = "Documents";
        renderCorpus(container, corpus);
        container.querySelector(".document-controls strong")?.scrollIntoView({ block: "center" });
    }

    function show(section) {
        navigation.section = section;
        panel.replaceChildren();
        corpusViews[section](panel, corpus, openDocument);
    }

    renderViewTabs(nav, Object.keys(corpusViews), navigation.section, show);
    show(navigation.section);
}
