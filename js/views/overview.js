import { element, json } from "../utils/dom.js";
import { layers } from "../components/layers.js";

export function overview(root, data, configuration) {
    const cards = element("div", null, "cards");
    for (const [name, value] of Object.entries({
        Characters: Array.from(data.text).length,
        Tokens: data.metadata?.stanza?.tokens?.length ?? "—",
        Annotations: data.annotations.length,
        Relations: data.relations.length,
    })) {
        const card = element("div", name);
        card.append(element("strong", value));
        cards.append(card);
    }
    root.append(cards, element("h3", "Annotations by layer"));
    if (!data.annotations.length) root.append(element("p", "No annotations found."));
    for (const [name, info] of layers(data, configuration)) {
        const row = element("div", null, "bar");
        const track = element("div");
        const fill = element("div");
        fill.style.width = 100 * info.count / data.annotations.length + "%";
        fill.style.backgroundColor = info.color;
        track.append(fill);
        row.append(element("span", name), track, element("strong", info.count));
        root.append(row);
    }
    root.append(element("h3", "Configuration"), element("p", configuration.description), json(configuration));
}
