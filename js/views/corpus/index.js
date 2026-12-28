import { renderConcordances } from "./concordances.js";
import { views } from "../index.js";
import { renderDocuments } from "./documents.js";
import { renderOverview } from "./overview.js";
import { renderSalience } from "./salience.js";

export const corpusViews = {
    Overview: renderOverview,
    Salience: renderSalience,
    Concordances: renderConcordances,
    Documents: renderDocuments,
    Data: (panel, corpus) => views.Data(panel, corpus.data, corpus.configuration),
};
