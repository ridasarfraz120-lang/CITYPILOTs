"use client";
import { useEffect, useRef, useState } from "react";
import { api, apiUrl } from "../../lib/api";
import { ensureBackend } from "../../lib/backend";
import DispatchRoad from "./DispatchRoad";
import RunTimeline from "./RunTimeline";
import { Step } from "./types";

/** Agent Studio: pick a request, watch the LLM dispatcher work, hand the plan to the map.
 *  The LLM only answers with JSON; the LangGraph agent on the backend validates it and runs the real Python tool.
 *  Layout: the road (live position) on top, the saved requests on the left, the run log on the right. */
export default function AgentStudio({ requests, llmCfg, llmLabel, onSettings, onOpenMap, autoText, auto, onConsumed }: { requests: any[]; llmCfg?: any; llmLabel: string; onSettings: () => void; onOpenMap: (args: any, mode: "plan" | "run") => void; autoText?: string; auto?: boolean; onConsumed?: () => void }) {
  const [tools, setTools] = useState<any>(null); const [text, setText] = useState(""); const [val, setVal] = useState(true);
  const [steps, setSteps] = useState<Step[]>([]); const [done, setDone] = useState<any>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [planned, setPlanned] = useState<any>(null); const [current, setCurrent] = useState<{ id?: number; text: string } | null>(null); const [status, setStatus] = useState<Record<number, any>>({}); const [now, setNow] = useState(Date.now());
  const real = llmCfg && llmCfg.provider !== "mock"; const abort = useRef<AbortController | null>(null);
  const llmBody = () => (real ? { provider: llmCfg.provider, api_key: llmCfg.api_key || undefined, model: llmCfg.model || undefined, base_url: llmCfg.base_url || undefined, temperature: llmCfg.temperature } : undefined);
  useEffect(() => { api("/api/agent/tools").then(setTools).catch(() => {}); }, []);
  useEffect(() => { if (!busy) return; const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t); }, [busy]);
  useEffect(() => { if (auto && autoText) { onConsumed?.(); setText(autoText); run(autoText); } }, [auto]);

  async function run(t: string, id?: number) {
    if (busy || !t.trim()) return;
    setSteps([]); setDone(null); setErr(""); setPlanned(null); setBusy(true); setCurrent({ id, text: t }); setText(t);
    const ac = new AbortController(); abort.current = ac; let rejected = 0, final: any = null;
    const upd = (f: (s: Step[]) => Step[]) => setSteps((s) => f(s.map((x) => ({ ...x }))));
    const last = (s: Step[]) => s[s.length - 1];
    try {
      await ensureBackend();
      const r = await fetch(apiUrl("/api/agent/stream"), { method: "POST", headers: { "Content-Type": "application/json" }, signal: ac.signal, body: JSON.stringify({ request: t, validation: val, level: 1, seed: Math.floor(Math.random() * 1e5), llm: llmBody() }) });
      if (!r.ok || !r.body) throw new Error(`backend answered ${r.status}`);
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done: fin } = await rd.read(); if (fin) break;
        buf += dec.decode(value, { stream: true }); const lines = buf.split("\n"); buf = lines.pop() || "";
        for (const ln of lines) {
          if (!ln.trim()) continue; const e = JSON.parse(ln);
          if (e.event === "llm_wait") upd((s) => [...s, { n: e.step, prompt: e.prompt, retry: e.retry, waiting: true, t0: Date.now() }]);
          else if (e.event === "llm_reply") upd((s) => { const x = last(s); if (x) { x.reply = e; x.waiting = false; } return s; });
          else if (e.event === "validation") { if (!e.ok) rejected++; upd((s) => { const x = last(s); if (x) x.validation = e; return s; }); }
          else if (e.event === "tool") { if (e.action === "plan_route" && e.data?.found !== false && e.data && !String(e.observation).startsWith("Error")) setPlanned({ args: e.args || {}, data: e.data }); upd((s) => { const x = [...s].reverse().find((y) => y.n === e.step); if (x) x.tool = e; return s; }); }
          else if (e.event === "done") { final = e; setDone(e); }
          else if (e.event === "error") setErr(e.message);
        }
      }
    } catch (e: any) { if (e?.name !== "AbortError") setErr(e?.message || "backend not reachable"); }
    setBusy(false);
    if (id !== undefined) setStatus((s) => ({ ...s, [id]: { ok: !!final && !final.llm_error, tools: final?.tool_calls ?? 0, rejected, ms: final?.total_ms } }));
  }

  const chip = (id: number) => { const s = status[id]; return s ? <span className={`badge ${s.ok ? "ok" : "bad"}`}>{s.ok ? `Done, ${s.tools} ${s.tools === 1 ? "tool" : "tools"}${s.rejected ? `, ${s.rejected} rejected` : ""}` : "Failed"}</span> : <span className="badge">Not run</span>; };

  // where the truck is, and what it is doing
  const last = steps[steps.length - 1];
  const stage = done ? 4 : !last ? (busy ? 1 : 0) : last.waiting ? 1 : !last.validation ? 2 : !last.validation.ok ? 1 : 3;
  const secs = last?.waiting ? ((now - last.t0) / 1000).toFixed(1) : "";
  const statusText = err ? "Stopped. " + err : done ? (done.llm_error ? "The LLM could not answer. See the message in the run log." : "Answer ready") : !busy ? "Ready. Choose a request and press Run."
    : !last ? "Sending the request" : last.waiting ? `Waiting for ${llmLabel}, ${secs} s` : !last.validation ? "Checking the call before anything runs" : !last.tool ? `Running the tool ${last.reply?.action || ""}` : "Reading the tool result";

  return (
    <div className="agent">
      <div className="astrip"><span className="badge" title="LLM used by the dispatcher">{llmLabel}</span><button onClick={onSettings}>LLM settings</button>
        <span className="mu">The LLM only writes JSON. LangGraph checks it and runs the real tool (A*, simulator).</span></div>

      <DispatchRoad stage={stage} busy={busy} finished={!!done} failed={!!err || !!done?.llm_error} status={statusText} />

      <div className="agrid">
        <aside className="aside">
          <section className="panel">
            <div className="ahead"><h3>Saved requests</h3><span className="mu">20 requests, easiest first</span></div>
            <div className="reqlist">{requests.map((r) => (
              <div key={r.id} className={`req ${current?.id === r.id ? "sel" : ""}`}>
                <div className="rid"><b>{r.id}</b><span>Level {r.level}</span></div>
                <div className="rbody"><div className="rt">{r.text}</div>{chip(r.id)}</div>
                <button className="p" disabled={busy} onClick={() => run(r.text, r.id)}>Run</button></div>))}</div>
          </section>

          <section className="panel"><div className="ahead"><h3>Your own request</h3></div>
            <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Example: Deliver stop 3 first, avoid mud, and use A*." />
            <div className="row" style={{ marginTop: 8 }}><label className="inl"><input type="checkbox" checked={val} onChange={(e) => setVal(e.target.checked)} /> Validate the LLM's calls</label>
              <button className="p" disabled={busy || !text.trim()} onClick={() => run(text)}>{busy ? "Running" : "Run this request"}</button>
              {busy && <button onClick={() => abort.current?.abort()}>Stop</button>}</div></section>

          <details className="panel"><summary><b>Tools bound to the LLM</b></summary>
            <p className="mu">Each tool is a Pydantic model. Its name and arguments are written into the system prompt.</p>
            <div className="toolgrid">{tools?.tools?.map((t: any) => (
              <div className="tool" key={t.name}><b>{t.name}</b><div className="mu">{t.doc}</div>
                <div className="targs">{t.args.length ? t.args.map((a: any) => <div key={a.name}><code>{a.name}</code> <span className="mu">{a.type}{a.required ? " (required)" : ""}</span></div>) : <span className="mu">no arguments</span>}</div></div>))}</div>
            {tools && <details><summary>Show the exact system prompt</summary><pre className="code">{tools.system_prompt}</pre></details>}
          </details>
        </aside>

        <section className="amain">
          {!current && steps.length === 0 && <div className="empty"><b>Nothing has run yet</b><p>Choose a saved request and press Run. The prompt, the LLM's answer, the validation and every tool call appear here, one step at a time.</p></div>}
          {(current || steps.length > 0) && <RunTimeline steps={steps} secs={secs} llmLabel={llmLabel} text={current?.text} err={err} done={done} planned={planned} onOpenMap={onOpenMap} />}
        </section>
      </div>
    </div>
  );
}
