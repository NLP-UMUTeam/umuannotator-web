import { element, table } from "../utils/dom.js";

export function linguistic(root, data) {
    const stanza = data.metadata?.stanza;
    const words = stanza?.sentences?.flatMap(s =>
        (s.words || []).map(w => ({...w, sentence_id: s.id}))) || [];
    const units = words.length ? words : stanza?.tokens;
    if (!units?.length) {
        return root.append(element("p", "No linguistic data. Use the full profile with a Stanza configuration."));
    }
    root.append(element("p", "Word and head IDs refer to the same sentence. Head 0 denotes the root."),
        table(["Sentence", "ID", "Word", "Lemma", "UPOS", "XPOS", "Head", "Relation", "Features"],
            units.map(w => [w.sentence_id, w.id ?? w.word_id, w.text, w.lemma, w.upos, w.xpos, w.head, w.deprel, w.feats])));
}
