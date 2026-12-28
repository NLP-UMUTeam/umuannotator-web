import { element } from "../utils/dom.js";

const percent = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 2 });

export function share(count, total) {
    if (!total) return "—";
    if (count > 0 && count / total < 0.0001) return "<0.01%";
    return percent.format(count / total);
}

export function bar(count, total, color) {
    const track = element("div", null, "metric-track");
    track.setAttribute("aria-hidden", "true");
    const fill = element("span");
    fill.style.width = (total ? 100 * count / total : 0) + "%";
    if (color) fill.style.backgroundColor = color;
    track.append(fill);
    return track;
}

export function metricBars(title, items, total, colors) {
    const section = element("section");
    const list = element("ul", null, "metric-bars");
    section.append(element("h3", title), list);
    for (const { key, count } of items) {
        const row = element("li");
        row.append(element("span", key), bar(count, total, colors?.get(key)?.color),
            element("strong", count.toLocaleString("en")), element("small", share(count, total)));
        list.append(row);
    }
    if (!items.length) section.append(element("p", "No entries available."));
    return section;
}
