import { views } from "../index.js";
import { renderDocuments } from "./documents.js";
import { renderOverview } from "./overview.js";

export const corpusViews = {
    Overview: renderOverview,
    Documents: renderDocuments,
    Data: (panel, corpus) => views.Data(panel, corpus.data, corpus.configuration),
};
