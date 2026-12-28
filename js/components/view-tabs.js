import { button } from "../utils/dom.js";

export function renderViewTabs(nav, names, current, onSelect, activeClass = "") {
    const tabs = new Map();

    function activate(name) {
        for (const [key, tab] of tabs) {
            tab.setAttribute("aria-pressed", key === name);
            if (activeClass) tab.classList.toggle(activeClass, key === name);
        }
    }

    for (const name of names) {
        tabs.set(name, button(name, () => {
            activate(name);
            onSelect(name);
        }));
    }
    nav.replaceChildren(...tabs.values());
    activate(current);
}
