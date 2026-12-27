let serial = 0;
export const state = { analyses: [], active: null, configurations: [], status: "Connecting…" };

export function createAnalysis() {
    const item = {
        name: "Analysis " + ++serial,
        configId: state.configurations[0]?.id || "",
        text: "", metadata: "", profile: "full",
        result: null, view: "Annotations", request: null, message: "",
    };
    state.analyses.push(item);
    state.active = item;
    return item;
}

export function closeAnalysis(item) {
    item.request?.abort();
    const index = state.analyses.indexOf(item);
    state.analyses.splice(index, 1);
    if (state.active === item) {
        state.active = state.analyses[index] || state.analyses.at(-1) || createAnalysis();
    }
}
