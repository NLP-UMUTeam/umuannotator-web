import { config } from "./config.js";

async function request(path, options = {}) {
    const response = await fetch(config.apiBaseUrl.replace(/\/$/, "") + path, options);
    const data = await response.json().catch(error => {
        if (error.name === "AbortError") throw error;
        return null;
    });
    if (!response.ok || !data) {
        const detail = data?.detail;
        const message = Array.isArray(detail)
            ? detail.map(item => item.msg).join(" · ")
            : detail;
        throw new Error(message || "Unexpected API response (HTTP " + response.status + ").");
    }
    return data;
}

export async function connect() {
    const options = { signal: AbortSignal.timeout(config.connectionTimeout), cache: "no-store" };
    const [health, capabilities] = await Promise.all([
        request("/health", options),
        request("/capabilities", options),
    ]);
    if (health.service !== "umuannotator" || !Array.isArray(capabilities.configurations)) {
        throw new Error("Check the API base URL.");
    }
    return capabilities.configurations;
}

export function analyze(payload, signal) {
    return request("/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal,
    });
}

export function analyzeBatch(files, options, signal) {
    const body = new FormData();
    for (const file of files) body.append("files", file, file.name);
    for (const [name, value] of Object.entries(options)) body.append(name, value);
    return request("/analyze/batch", { method: "POST", body, signal });
}
