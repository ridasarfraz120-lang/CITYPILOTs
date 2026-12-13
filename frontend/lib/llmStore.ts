import { LLMCfg, MOCK } from "../components/dialogs/LLMSettings";

/** The LLM choice is shared by the pages (/ and /agent). The key lives in sessionStorage (this tab only - gone when the tab closes);
 *  localStorage keeps provider + model, and the key too only when "remember" is ticked. */
export const llmReady = (c: LLMCfg) => c.provider !== "mock" && (!!c.api_key || c.provider === "ollama");
export const llmLabel = (c: LLMCfg) => (c.provider === "mock" ? "simulated model" : `${c.provider} (${c.model})`);

export function loadLlm(): LLMCfg {
  try {
    const s = JSON.parse(sessionStorage.getItem("oel-llm-session") || "null"); if (s && s.provider) return { ...MOCK, ...s };
    const l = JSON.parse(localStorage.getItem("oel-llm") || "null"); if (l && l.provider) return { ...MOCK, ...l };
  } catch {}
  return MOCK;
}

export function saveLlm(c: LLMCfg) {
  try {
    if (c.provider === "mock") { sessionStorage.removeItem("oel-llm-session"); localStorage.setItem("oel-llm", "{}"); return; }
    sessionStorage.setItem("oel-llm-session", JSON.stringify(c));
    localStorage.setItem("oel-llm", JSON.stringify({ ...c, api_key: c.remember ? c.api_key : "" }));
  } catch {}
}
