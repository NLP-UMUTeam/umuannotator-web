// API offsets count Unicode code points. JavaScript regex indices count UTF-16 units.
function* textSpans(text, pattern) {
    let offset = 0;
    let previous = 0;
    for (const match of text.matchAll(pattern)) {
        offset += Array.from(text.slice(previous, match.index)).length;
        const start = offset;
        offset += Array.from(match[0]).length;
        previous = match.index + match[0].length;
        yield { start, end: offset };
    }
}

function* annotationSpans(annotations, field, pattern) {
    const seen = new Set();
    for (const annotation of annotations) {
        const meta = annotation.metadata;
        const values = field === "concept"
            ? [meta?.concept_uri, meta?.concept_name, meta?.concept_id]
            : [annotation[field]];
        if (!values.some(value => value && pattern.test(value))) continue;
        const key = annotation.start + ":" + annotation.end;
        if (seen.has(key)) continue;
        seen.add(key);
        yield annotation;
    }
}

function context(chars, start, step, limit) {
    let index = start;
    let words = 0;
    let inWord = false;
    while (index >= 0 && index < chars.length) {
        const space = !/[\p{L}\p{N}\p{M}]/u.test(chars[index]);
        if (!space && !inWord && ++words > limit) break;
        inWord = !space;
        index += step;
    }
    const slice = step < 0 ? chars.slice(index + 1, start + 1) : chars.slice(start, index);
    return slice.join("").trim().replace(/\s+/gu, " ");
}

export function concordances(documents, { query, field, sensitive, windowSize }) {
    const rows = [];
    if (!query.trim()) return rows;
    const literal = query.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const flags = sensitive ? "u" : "iu";
    const pattern = new RegExp(literal, field === "text" ? flags + "g" : flags);
    documents.forEach((doc, index) => {
        const spans = field === "text" ? textSpans(doc.text, pattern)
            : annotationSpans(doc.annotations, field, pattern);
        let chars;
        for (const { start, end } of spans) {
            chars ??= Array.from(doc.text);
            if (!Number.isInteger(start) || !Number.isInteger(end) ||
                start < 0 || end <= start || end > chars.length) continue;
            const left = context(chars, start - 1, -1, windowSize);
            rows.push({
                index, id: doc.metadata?.doc_id ?? index,
                filename: doc.metadata?.upload?.filename ?? "",
                start, end, left,
                leftKey: left.split(" ").reverse().join(" "),
                match: chars.slice(start, end).join(""),
                right: context(chars, end, 1, windowSize),
            });
        }
    });
    return rows;
}

export function sortRows(rows, key, descending) {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base", ignorePunctuation: true });
    rows.sort((a, b) => {
        const order = key === "index" ? a.index - b.index || a.start - b.start
            : collator.compare(a[key], b[key]);
        return (descending ? -order : order) || a.index - b.index || a.start - b.start;
    });
}

export function toCSV(rows) {
    const keys = ["id", "filename", "start", "end", "left", "match", "right"];
    function cell(value) {
        let text = String(value);
        if (/^\s*[=+@-]|^[\t\r\n]/u.test(text)) text = "'" + text;
        return '"' + text.replaceAll('"', '""') + '"';
    }
    return [keys.join(","), ...rows.map(row => keys.map(k => cell(row[k])).join(","))].join("\r\n");
}
