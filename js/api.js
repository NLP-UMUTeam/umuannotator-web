import { config } from "./config.js";

async function request(path, options = {}) {
    const response = await fetch(config.apiBaseUrl.replace(/\/$/, "") + path, options);
    const data = await response.json().catch(() => null);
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
