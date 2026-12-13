"use client";
import AppSwitch from "../../components/ui/AppSwitch";
import Logo from "../../components/ui/Logo";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../lib/api";
import { useNet } from "../../lib/net";
import { applyAppearance, DEFAULT_APPEARANCE } from "../../lib/themes";
import { loadLlm, saveLlm, llmReady, llmLabel } from "../../lib/llmStore";
import LLMSettings, { LLMCfg, MOCK } from "../../components/dialogs/LLMSettings";
import AgentStudio from "../../components/agent/AgentStudio";
import ErrorBoundary from "../../components/ui/ErrorBoundary";

/** /agent - the LLM dispatcher on its own page: pick a request -> the prompt goes to the LLM -> its JSON answer -> validation -> tools -> result.
 *  The result card then offers "Plan" / "Run": that opens the main page (/) with the LLM's settings applied and runs them on the map. */
export default function AgentPage() {
  const router = useRouter();
  const [llm, setLlm] = useState<LLMCfg>(MOCK); const [open, setOpen] = useState(false); const [ready, setReady] = useState(false);
  const [reqs, setReqs] = useState<any[]>([]); const [apiOk, setApiOk] = useState<boolean | null>(null); const net = useNet(); const [group, setGroup] = useState<string>(""); const [autoText, setAutoText] = useState("");

  useEffect(() => {
    try { const t = JSON.parse(localStorage.getItem("oel-appearance") || "null"); applyAppearance({ ...DEFAULT_APPEARANCE, ...(t || {}) }); } catch {}
    const l = loadLlm(); setLlm(l); setReady(true); if (!llmReady(l)) setOpen(true);
    api("/api/requests").then((r) => { setReqs(r); setApiOk(true); }).catch(() => setApiOk(false));
    api("/api/group").then((g) => setGroup((g.members || []).map((m: any) => `${m.name} (${m.cms})`).join(", "))).catch(() => {});
    try { const a = new URLSearchParams(window.location.search).get("auto"); if (a) { setAutoText(a); window.history.replaceState(null, "", "/agent"); } } catch {}
  }, []);

  const save = (c: LLMCfg) => { setLlm(c); saveLlm(c); };
  const openOnMap = (args: any, mode: "plan" | "run") => { try { sessionStorage.setItem("oel-handoff", JSON.stringify({ args, mode })); } catch {} router.push("/"); };   // the map page reads it on load (the URL is not updated yet at that moment)

  return (
    <>
      <AppSwitch />
      <div className="top">
        <h1 style={{ display: "flex", alignItems: "center", gap: 10 }}><Logo size={30} />LLM Agent <small className="h1sub">20 commands</small></h1>
        <div className="stamp">{group || "…"}</div>
        <span><span className={`dot ${apiOk === null ? "" : apiOk ? "on" : "off"}`} />{apiOk ? (net.stale ? "Saved data (server unreachable)" : "API connected") : apiOk === false ? "API offline" : "connecting…"}</span>
        <button onClick={() => setOpen(true)} title="Choose the LLM provider and enter an API key">{llm.provider === "mock" ? "Choose an LLM" : llmLabel(llm)} </button>
      </div>
      {apiOk === false && <div className="banner">The backend is not reachable. Start it with <code>python -m uvicorn api.server:app --port 8000</code> (inside the backend folder) and reload.</div>}
      {open && <LLMSettings cfg={llm} required={!llmReady(llm)} onSave={save} onClose={() => setOpen(false)} />}
      <div className="agentpage">
        <ErrorBoundary>
          {ready && <AgentStudio requests={reqs} llmCfg={llm} llmLabel={llmLabel(llm)} onSettings={() => setOpen(true)} onOpenMap={openOnMap} autoText={autoText} auto={!!autoText && llmReady(llm)} onConsumed={() => setAutoText("")} />}
        </ErrorBoundary>
      </div>
    </>
  );
}
