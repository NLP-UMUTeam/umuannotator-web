import { index } from "./controllers/workspace.js";

index().catch(error => {
    document.querySelector("#app").textContent = "Could not load workspace. " + error.message;
});
