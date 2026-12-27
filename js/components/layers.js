const palette = ["#ffd6d6", "#eadcf8", "#d6e4ff", "#fff2cc", "#d2efea", "#ffd9bc", "#e2f7d4"];

// The API lists annotator names, which may differ from the actual output layers.
export function layers(data, configuration) {
    const map = new Map();
    for (const annotation of data.annotations) {
        const name = annotation.layer;
        if (!map.has(name)) {
            const match = configuration.annotators?.find(a =>
                a.layer === name || a.name === name ||
                (a.name === "stanza-ner" && name === "ner") ||
                (a.name === "quantity" && name === "cantidades"));
            const color = /^#[0-9a-f]{6}$/i.test(match?.color)
                ? match.color : palette[map.size % palette.length];
            map.set(name, { count: 0, color });
        }
        map.get(name).count++;
    }
    return map;
}
