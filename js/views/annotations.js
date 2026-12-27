import { element, button, table, json } from "../utils/dom.js";
import { layers } from "../components/layers.js";

export function annotations(root, data, configuration) {
    const colors = layers(data, configuration);
    const enabled = new Set(colors.keys());
    const controls = element("div", null, "row filters");
    const text = element("article", null, "annotated");
    const inspector = element("aside");
    const split = element("div", null, "split");
    const list = element("div");
    const search = element("input");
    search.type = "search";
    search.placeholder = "Filter by text, label, layer or source";
    search.setAttribute("aria-label", "Filter annotations");
    split.append(text, inspector);
    root.append(controls, split, search, list);
    // Python indexes Unicode code points. JS string slicing uses UTF-16 units.
    const chars = Array.from(data.text);
    let visible = [];
    let segments = [];

    function inspect(items) {
        inspector.replaceChildren(element("h3", "Inspector"));
        if (!items.length) {
            inspector.append(element("p", "Select a highlight or table entry to inspect its properties."));
        }
        for (const a of items) {
            const details = element("details");
            details.open = items.length === 1;
            const summary = element("summary", a.text + " · " + a.label);
            summary.style.borderLeft = "5px solid " + colors.get(a.layer).color;
            details.append(summary, json(a));
            inspector.append(details);
        }
        for (const [node, group] of segments) {
            node.classList.toggle("selected", group.some(a => items.includes(a)));
        }
    }

    function rows() {
        const query = search.value.toLowerCase();
        const matches = visible.filter(a =>
            [a.text, a.layer, a.label, a.source].join(" ").toLowerCase().includes(query));
        list.replaceChildren(matches.length ? table(
            ["Text", "Label", "Layer", "Start", "End", "Source"],
            matches.map(a => [
                button(a.text, () => {
                    inspect([a]);
                    inspector.scrollIntoView({block: "nearest"});
                }, "link"),
                a.label, a.layer, a.start, a.end, a.source,
            ])
        ) : element("p", "No matching annotations."));
    }

    function draw() {
        visible = data.annotations.filter(a => enabled.has(a.layer));
        segments = [];
        text.replaceChildren();
        // Sweep boundaries so crossing and identical spans remain selectable.
        const starts = new Map(), ends = new Map();
        for (const a of visible) {
            if (a.start < 0 || a.end > chars.length || a.start >= a.end) continue;
            for (const [map, pos] of [[starts, a.start], [ends, a.end]]) {
                if (!map.has(pos)) map.set(pos, []);
                map.get(pos).push(a);
            }
        }
        const points = [...new Set([0, ...starts.keys(), ...ends.keys(), chars.length])].sort((a,b) => a-b);
        const active = new Set();
        for (let i = 0; i < points.length - 1; i++) {
            const pos = points[i];
            for (const a of ends.get(pos) || []) active.delete(a);
            for (const a of starts.get(pos) || []) active.add(a);
            const part = chars.slice(pos, points[i+1]).join("");
            if (!active.size) {
                text.append(part);
                continue;
            }
            const group = [...active];
            const mark = button(part, () => inspect(group), "mark");
            mark.style.backgroundColor = colors.get(group[0].layer).color;
            mark.title = group.map(a => a.layer + " · " + a.label).join("\n");
            if (group.length > 1) mark.classList.add("multiple");
            text.append(mark);
            segments.push([mark, group]);
        }
        inspect([]);
        rows();
    }

    for (const [name, info] of colors) {
        const toggle = button(name + " · " + info.count, () => {
            if (enabled.has(name)) enabled.delete(name);
            else enabled.add(name);
            toggle.setAttribute("aria-pressed", enabled.has(name));
            draw();
        });
        toggle.style.setProperty("--chip", info.color);
        toggle.setAttribute("aria-pressed", true);
        controls.append(toggle);
    }
    search.oninput = rows;
    draw();
}
