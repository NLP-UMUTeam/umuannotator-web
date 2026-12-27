export const $ = selector => document.querySelector(selector);

export function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
}

export function button(text, action, className) {
    const node = element("button", text, className);
    node.type = "button";
    node.onclick = action;
    return node;
}

export function table(headers, rows) {
    const wrap = element("div", null, "table-wrap");
    const table = element("table");
    const head = table.createTHead().insertRow();
    for (const header of headers) head.append(element("th", header));
    const body = table.createTBody();
    for (const row of rows) {
        const tr = body.insertRow();
        for (const value of row) tr.insertCell().append(value ?? "—");
    }
    wrap.append(table);
    return wrap;
}

export function json(value) {
    return element("pre", JSON.stringify(value, null, 2));
}
