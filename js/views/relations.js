import { element, json, table } from "../utils/dom.js";

export function relations(root, data) {
    if (!data.relations.length) return root.append(element("p", "No relations in this document."));
    const rows = data.relations.map(relation => {
        const args = element("div");
        for (const arg of relation.arguments) {
            const detail = element("details");
            detail.append(element("summary", arg.role + " · " + arg.text), json(arg));
            args.append(detail);
        }
        const predicate = element("details");
        predicate.append(element("summary", relation.predicate.text), json(relation.predicate));
        const type = element("details");
        type.append(element("summary", relation.type), json({
            id: relation.id, source: relation.source, score: relation.score, metadata: relation.metadata,
        }));
        return [type, predicate, args];
    });
    root.append(element("p", "Expand a relation, predicate or argument to see its properties."),
        table(["Relation", "Predicate", "Arguments"], rows));
}
