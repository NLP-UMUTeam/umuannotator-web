import { element, button, table, json } from "../utils/dom.js";
import { layers } from "../components/layers.js";

const pretty = value => String(value ?? "").replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
const subject = arg => ["subject", "speaker"].includes(arg.role);
const valid = (part, size) => Number.isInteger(part?.start) && Number.isInteger(part.end)
    && part.start >= 0 && part.end > part.start && part.end <= size;

function expandable(title, value) {
    const details = element("details");
    details.append(element("summary", title));
    details.ontoggle = () => {
        if (details.open && !details.querySelector("pre")) details.append(json(value));
    };
    return details;
}

export function relations(root, data, configuration = {}) {
    const items = data.relations;
    if (!items.length) return root.append(element("p", "No relations in this document."));
    // Keep existing stylesheet imports intact across workspace versions.
    if (!document.getElementById("relations-css")) {
        const link = element("link");
        link.id = "relations-css";
        link.rel = "stylesheet";
        link.href = new URL("../../css/components/relations.css", import.meta.url).href;
        document.head.append(link);
    }
    const colors = layers(data, configuration);
    const chars = Array.from(data.text);
    const slice = (a, b) => chars.slice(a, b).join("");
    const view = element("section", null, "rel-view");
    const context = element("div", null, "rel-context");
    const tools = element("div", null, "row spread");
    const filters = element("div", null, "row rel-filters");
    const search = element("input");
    search.type = "search";
    search.placeholder = "Search text, role, predicate or source";
    search.setAttribute("aria-label", "Filter relations");
    tools.append(filters, search);
    const cards = element("div", null, "rel-cards");
    const inspector = element("aside");
    inspector.setAttribute("aria-live", "polite");
    const grid = element("div", null, "rel-grid");
    grid.append(cards, inspector);
    const list = element("div", null, "rel-list");
    const count = element("small");
    count.setAttribute("role", "status");
    view.append(context, tools, count, grid, list);
    root.append(view);

    let filter = null;
    let selected = null;
    const entries = new Map();
    const counts = new Map();
    for (const r of items) counts.set(r.type, (counts.get(r.type) || 0) + 1);

    function mark(annotation, text) {
        const node = element("mark", text);
        node.style.backgroundColor = colors.get(annotation.layer)?.color || "#eeeae4";
        node.title = [annotation.layer, annotation.label].filter(Boolean).join(" · ");
        return node;
    }

    function highlight(node, part) {
        if (!valid(part, chars.length) || slice(part.start, part.end) !== part.text) {
            node.append(part.text || "—");
            return;
        }
        let cursor = part.start;
        // Highlight the longest span at each start. All matches remain in the inspector.
        const spans = [...(part.annotations || [])].sort((a,b) => a.start-b.start || b.end-a.end);
        for (const a of spans) {
            if (!valid(a, chars.length) || a.start < cursor || a.end > part.end) continue;
            node.append(slice(cursor, a.start), mark(a, slice(a.start, a.end)));
            cursor = a.end;
        }
        node.append(slice(cursor, part.end));
    }

    function showContext(part) {
        context.replaceChildren();
        if (!valid(part, chars.length)) {
            context.append(data.text);
            return;
        }
        const sentences = data.metadata?.stanza?.sentences || [];
        const sentence = sentences.find(s => valid(s, chars.length) && s.start <= part.start && s.end >= part.end);
        const start = sentence?.start ?? Math.max(0, part.start - 110);
        const end = sentence?.end ?? Math.min(chars.length, part.end + 110);
        const label = Number.isInteger(sentence?.id) ? "Sentence " + (sentence.id + 1) : "Context";
        context.append(element("small", label, "rel-label"),
            (!sentence && start ? "…" : "") + slice(start, part.start),
            element("mark", slice(part.start, part.end)),
            slice(part.end, end) + (!sentence && end < chars.length ? "…" : ""));
    }

    function select(r, part = null, annotation = null) {
        selected = r;
        for (const [item, entry] of entries) {
            entry.card.classList.toggle("rel-selected", item === r);
            entry.jump.setAttribute("aria-pressed", item === r);
            for (const [p, node] of entry.nodes) node.setAttribute("aria-pressed", item === r && p === part);
        }
        const focus = annotation || part || r.predicate;
        showContext(focus);
        const title = annotation ? "Linked annotation" : part ? pretty(part.role || "predicate") : pretty(r.type);
        inspector.replaceChildren(element("h3", "Inspector"), element("small", title, "rel-label"),
            element("div", focus.text, "rel-quote"));
        const fields = element("dl");
        const values = annotation
            ? { Layer: annotation.layer, Label: annotation.label, Match: annotation.match, Normalized: annotation.metadata?.normalized }
            : { Relation: r.type, Lemma: focus.lemma, Speech: r.metadata?.speech_type, Rule: r.metadata?.source_relation_rule || r.metadata?.rule };
        if (valid(focus, chars.length)) values.Span = "[" + focus.start + ", " + focus.end + ")";
        for (const [key, value] of Object.entries(values)) {
            if (value != null) fields.append(element("dt", key), element("dd",
                typeof value === "object" ? JSON.stringify(value) : value));
        }
        inspector.append(fields);
        if (part) inspector.append(button("← Relation details", () => select(r)));
        const links = (part ? [part] : r.arguments).flatMap(p => (p.annotations || []).map(a => [p,a]));
        if (links.length) inspector.append(element("h3", "Linked annotations · " + links.length));
        for (const [p,a] of links) {
            const link = button("", () => select(r, p, a), "rel-link");
            link.append(mark(a, a.text), element("small", [a.label, a.match].filter(Boolean).join(" · ")));
            inspector.append(link);
        }
        inspector.append(expandable("JSON", annotation || part || r));
    }

    function makeRow(r, index) {
        const card = element("article", null, "rel-card");
        const heading = element("div", null, "row spread");
        const title = button(pretty(r.type), () => select(r), "rel-title");
        title.prepend(element("small", String(index + 1).padStart(2, "0"), "rel-num"));
        const id = r.metadata?.sentence_id;
        const hint = [pretty(r.metadata?.speech_type), Number.isInteger(id) ? "Sentence " + (id + 1) : ""];
        heading.append(title, element("small", hint.filter(Boolean).join(" · ")));
        const flow = element("div", null, "rel-flow");
        const nodes = new Map();
        const left = r.arguments.filter(subject);
        const right = r.arguments.filter(a => !subject(a));
        const groups = [left, [r.predicate], right];
        for (const [i, parts] of groups.entries()) {
            if (!parts.length) continue;
            if (nodes.size) {
                const arrow = element("span", "→", "rel-arrow");
                arrow.setAttribute("aria-hidden", "true");
                flow.append(arrow);
            }
            const group = element("div", null, ["rel-subject","rel-verb","rel-object"][i]);
            for (const p of parts) {
                const node = button("", () => select(r, p), "rel-node");
                node.append(element("span", pretty(p.role || "predicate"), "rel-label"));
                highlight(node, p);
                group.append(node);
                nodes.set(p, node);
            }
            flow.append(group);
        }
        card.append(heading, flow);
        cards.append(card);
        const jump = button("Inspect", () => {
            select(r);
            title.focus({preventScroll: true});
            card.scrollIntoView({block: "center"});
        }, "rel-jump");
        entries.set(r, {card, nodes, jump});
        const args = element("div");
        for (const a of r.arguments) args.append(expandable(a.role + " · " + a.text, a));
        return [jump, expandable(r.type, r), expandable(r.predicate.text, r.predicate), args, r.source];
    }

    function draw() {
        entries.clear();
        cards.replaceChildren();
        list.replaceChildren();
        const query = search.value.trim().toLowerCase().replaceAll("_", " ");
        const rows = [];
        items.forEach((r, i) => {
            if (filter !== null && filter !== r.type) return;
            const fields = [r.type, r.source, r.predicate.text, r.predicate.lemma,
                ...r.arguments.flatMap(a => [a.text, a.role])];
            if (query && !fields.join(" ").toLowerCase().replaceAll("_", " ").includes(query)) return;
            rows.push(makeRow(r, i));
        });
        count.textContent = rows.length + " of " + items.length + " relations";
        grid.hidden = context.hidden = list.hidden = !rows.length;
        if (!rows.length) {
            count.textContent = "No matches. Try another filter or search term.";
            inspector.replaceChildren();
            return;
        }
        list.append(table(["", "Relation", "Predicate", "Arguments", "Source"], rows));
        select(entries.has(selected) ? selected : entries.keys().next().value);
    }

    const chips = new Map();
    for (const [type, total] of [[null, items.length], ...counts]) {
        const chip = button((type === null ? "All" : pretty(type)) + " · " + total, () => {
            filter = type;
            for (const [key, node] of chips) node.setAttribute("aria-pressed", key === filter);
            draw();
        });
        chip.setAttribute("aria-pressed", type === filter);
        filters.append(chip);
        chips.set(type, chip);
    }
    search.oninput = draw;
    draw();
}
