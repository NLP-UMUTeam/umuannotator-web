let serial = 0;
export const state = { analyses: [], active: null, configurations: [], status: "Connecting…" };

export function createAnalysis() {
    const item = {
        name: "Analysis " + ++serial,
        configId: state.configurations[0]?.id || "",
        mode: "text", files: [], corpus: null,
        options: { text_mode: "document", text_column: "text", id_column: "id", sep: ",", top: "20" },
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

export function createCorpusResult(data, configuration, profile) {
    return {
        data, configuration, profile,
        navigation: {
            section: "Overview",
            index: 0,
            documentView: "Annotations",
        },
    };
}
