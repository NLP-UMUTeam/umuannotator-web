import { annotations } from "./annotations.js";
import { overview } from "./overview.js";
import { relations } from "./relations.js";
import { linguistic } from "./linguistic.js";
import { data } from "./data.js";

export const views = {
    Overview: overview,
    Annotations: annotations,
    Relations: relations,
    Linguistic: linguistic,
    Data: data,
};
