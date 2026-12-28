import { renderViewTabs } from "./view-tabs.js";
import { views } from "../views/index.js";

export function renderDocumentView(nav, panel, data, configuration, current, onChange, activeClass = "") {
    function show(name) {
        panel.replaceChildren();
        views[name](panel, data, configuration);
    }

    renderViewTabs(nav, Object.keys(views), current, name => {
        onChange(name);
        show(name);
    }, activeClass);
    show(current);
}
