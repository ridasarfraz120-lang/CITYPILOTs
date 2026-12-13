"use client";
import React, { useEffect, useState } from "react";
import { api } from "../../lib/api";

export type LLMCfg = { provider: string; api_key: string; model: string; base_url: string; temperature: number; remember: boolean };
export const MOCK: LLMCfg = { provider: "mock", api_key: "", model: "", base_url: "", temperature: 0, remember: false };

/** Runtime LLM settings: pick a provider, paste an API key, choose a model, test it. The key goes only to your own local backend,
 *  which forwards it to the provider; it is never written to disk or logs. "Remember" keeps it in this browser's localStorage. */
export default function LLMSettings({ cfg, onSave, onClose, required = false }: { cfg: LLMCfg; onSave: (c: LLMCfg) => void; onClose: () => void; required?: boolean }) {
  const [c, setC] = useState<LLMCfg>(cfg); const [providers, setProviders] = useState<any[]>([]); const [models, setModels] = useState<string[]>([]);
  const [msg, setMsg] = useState<any>(null); const [busy, setBusy] = useState(""); const [show, setShow] = useState(false);
  useEffect(() => { api("/api/llm/providers").then((ps) => { setProviders(ps); setC((x) => { if (x.provider !== "mock") return x; const p = ps.find((q: any) => q.id === "gemini"); return p ? { ...x, provider: "gemini", model: p.default_model || "" } : x; }); }).catch(() => {}); }, []);
  const prov = providers.find((p) => p.id === c.provider); const isMock = c.provider === "mock"; const FREE = ["gemini", "grok", "groq", "openrouter"]; const ready = !isMock && !!c.model.trim() && (prov?.needs_key === false || !!c.api_key.trim()); const unsupported = prov && prov.supported === false;
  const pick = (id: string) => { const p = providers.find((x) => x.id === id); setC({ ...c, provider: id, model: p?.default_model || "", base_url: id === "custom" ? c.base_url : "", api_key: id === c.provider ? c.api_key : "" }); setModels([]); setMsg(null); };
  const body = () => ({ provider: c.provider, api_key: c.api_key || undefined, model: c.model || undefined, base_url: c.base_url || undefined, temperature: c.temperature });
  async function test() { setBusy("test"); setMsg(null); try { const r = await api("/api/llm/test", body()); setMsg(r.ok ? { ok: true, t: `✔ connected · reply “${r.reply}” · ${r.latency_ms} ms · ${r.model}` } : { ok: false, t: r.error }); } catch { setMsg({ ok: false, t: "backend not reachable" }); } setBusy(""); }
  async function load() { setBusy("models"); setMsg(null); try { const r = await api("/api/llm/models", body()); if (r.error) setMsg({ ok: false, t: r.error }); else { setModels(r.models); setMsg({ ok: true, t: `${r.models.length} models loaded – pick one in the Model box` }); } } catch { setMsg({ ok: false, t: "backend not reachable" }); } setBusy(""); }
  return (
    <div className="modal" onClick={required ? undefined : onClose}>
      <div className="card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="LLM settings">
        <h3 style={{ marginTop: 0 }}>Choose the LLM and enter its API key</h3>
        <label>Provider</label>
        <select aria-label="llm provider" value={c.provider} onChange={(e) => pick(e.target.value)}>
                    {FREE.map((id) => providers.find((p) => p.id === id)).filter(Boolean).map((p: any) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        {isMock && <p className="mu">The simulated dispatcher uses a seeded error model (wrong tool, invented arguments, ignored constraints). Choose a real provider for the numbers you report.</p>}
        {prov && !isMock && <p className="mu">{prov.note} {prov.key_url && <a href={prov.key_url} target="_blank" rel="noreferrer">Get a key →</a>}</p>}
        {unsupported && <p className="bad"><b>Not usable for the dispatcher.</b> Higgsfield exposes a media-generation API (images / video), not a text chat model. Pick Google AI Studio, Groq, OpenRouter … instead.</p>}
        {!isMock && !unsupported && <>
          {prov?.needs_key !== false && <><label>API key</label><div className="row"><input aria-label="api key" type={show ? "text" : "password"} value={c.api_key} placeholder="paste your key" autoComplete="off" onChange={(e) => setC({ ...c, api_key: e.target.value })} style={{ flex: 1 }} /><button onClick={() => setShow(!show)}>{show ? "hide" : "show"}</button></div></>}
          <label>Model</label><input aria-label="model" list="llm-models" value={c.model} placeholder={prov?.default_model || "model id"} onChange={(e) => setC({ ...c, model: e.target.value })} /><datalist id="llm-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
          {(c.provider === "custom" || c.provider === "ollama") && <><label>Base URL</label><input aria-label="base url" value={c.base_url} placeholder={prov?.base_url || "https://host/v1"} onChange={(e) => setC({ ...c, base_url: e.target.value })} /></>}
          <label>Temperature <b>{c.temperature.toFixed(1)}</b></label><input type="range" min={0} max={1} step={0.1} value={c.temperature} onChange={(e) => setC({ ...c, temperature: +e.target.value })} />
          <label className="inl" style={{ margin: "6px 0" }}><input type="checkbox" checked={c.remember} onChange={(e) => setC({ ...c, remember: e.target.checked })} /> remember the key on this device (browser localStorage)</label>
          <div className="row"><button disabled={!!busy} onClick={test}>{busy === "test" ? "Testing…" : "Test connection"}</button><button disabled={!!busy} onClick={load}>{busy === "models" ? "Loading…" : "Load models"}</button></div>
        </>}
        {msg && <p className={msg.ok ? "ok" : "bad"} role="status">{msg.t}</p>}
        <p className="mu">The key is sent only to your own backend (localhost), which forwards it to the provider. It is not written to disk or logged{c.remember ? "; it will be kept in this browser" : "; it is forgotten when you close the tab"}.</p>
        <div className="row"><button className="p" disabled={!!unsupported || !ready} onClick={() => { onSave(c); onClose(); }}>{required ? "Save & start" : "Save"}</button>{!required && <button onClick={onClose}>Cancel</button>}</div>
      </div>
    </div>
  );
}
