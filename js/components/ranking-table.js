import { button, element } from "../utils/dom.js";

const collator = new Intl.Collator("en", { numeric: true });

export function rankingTable(title, items, columns, initialKey, sort = {}) {
    const section = element("section");
    section.append(element("h3", title));
    if (!items.length) {
        section.append(element("p", "No entries available."));
        return section;
    }

    const wrap = element("div", null, "table-wrap");
    const grid = element("table");
    grid.setAttribute("aria-label", title);
    const head = element("tr");
    const header = element("thead");
    const body = element("tbody");
    header.append(head);
    grid.append(header, body);
    wrap.append(grid);
    section.append(wrap);

    let active = sort.key ?? initialKey;
    let descending = sort.descending ?? true;
    function draw() {
        const key = columns.find(column => column.key === active).field ?? active;
        const sorted = [...items].sort((a, b) => {
            const order = typeof a[key] === "number"
                ? a[key] - b[key] : collator.compare(a[key], b[key]);
            return descending ? -order : order;
        });
        columns.forEach((column, i) => {
            const cell = head.children[i];
            if (column.key === active) {
                cell.setAttribute("aria-sort", descending ? "descending" : "ascending");
            } else {
                cell.removeAttribute("aria-sort");
            }
        });
        body.replaceChildren();
        for (const item of sorted) {
            const row = element("tr");
            for (const column of columns) {
                const value = item[column.field ?? column.key];
                const cell = element("td");
                if (column.render) cell.append(column.render(item));
                else cell.textContent = column.format ? column.format(value) : value;
                row.append(cell);
            }
            body.append(row);
        }
        wrap.scrollTop = 0;
    }

    for (const column of columns) {
        const cell = element("th");
        cell.scope = "col";
        cell.append(button(column.label, () => {
            descending = active === column.key ? !descending : Boolean(column.numeric);
            active = column.key;
            sort.key = active;
            sort.descending = descending;
            draw();
        }));
        head.append(cell);
    }
    draw();
    return section;
}
