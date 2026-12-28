import { renderViewTabs } from "./view-tabs.js";
import { views } from "../views/index.js";

export function renderDocumentView(nav, panel, data, configuration, current, onChange, activeClass = "", registry = views) {
    function show(name) {
        panel.replaceChildren();
        registry[name](panel, data, configuration);
    }

    renderViewTabs(nav, Object.keys(registry), current, name => {
        onChange(name);
        show(name);
    }, activeClass);
    show(current);
}
