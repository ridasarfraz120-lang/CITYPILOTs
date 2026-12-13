"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { llmReady, llmLabel } from "../../lib/llmStore";
import { Panel, Stat, Busy } from "./common";

const KIND: Record<string, string> = { wrong_tool: "wrong tool", invented_value: "invented value", invalid_json: "not JSON" };

function Card({ r }: { r: any }) {
  return <article className={`dcard ${r.executed ? "" : "blocked"}`}>
    <header><b>{r.request}</b>{r.expected_tool && <span className="tag">expected {r.expected_tool}</span>}<span className={`tag ${r.executed ? "good" : "bad"}`}>{r.executed ? "executed" : "blocked"}</span></header>
    <ol className="attempts">{r.attempts.map((a: any, i: number) => <li key={i}><span className="an">attempt {i + 1}</span><code>{(a.raw || a.error || "").trim().slice(0, 240)}</code>
      {a.issues.length ? a.issues.map((x: string, k: number) => <p key={k} className="issue">✗ {x}</p>) : <p className="okline">✓ passed validation</p>}</li>)}</ol>
    {r.executed && <div className="dres"><span className="tag">{r.tool}</span><code>{JSON.stringify(r.args)}</code></div>}
    <p className="ans">{r.answer}</p>
    {r.incidents.length > 0 && <div className="inc">{r.incidents.map((x: any, i: number) => <span key={i} className={`tag ${x.kind === "wrong_tool" ? "warn" : "bad"}`}>{KIND[x.kind] || x.kind}</span>)}</div>}
  </article>;
}

export default function DispatcherTab({ llm, onSettings, ov, preset }: { llm: any; onSettings: () => void; ov: any; preset?: any }) {
  const [reqs, setReqs] = useState<any>(null); const [suite, setSuite] = useState<any>(null); const [busy, setBusy] = useState(""); const [text, setText] = useState(""); const [chat, setChat] = useState<any[]>([]); const [err, setErr] = useState("");
  const cfg = llm.provider === "mock" ? null : llm;
  useEffect(() => { api("/api/tower/dispatch/requests").then(setReqs).catch(() => {}); }, []);
  const runSuite = async () => { setBusy("suite"); setErr(""); try { const s = await api("/api/tower/dispatch/suite", { llm: cfg }); if (s.error) setErr(s.error); else setSuite(s); } catch (e: any) { setErr(String(e.message || e)); } setBusy(""); };
  const ask = async (t: string) => { if (!t.trim()) return; setBusy("one"); setErr(""); try { const r = await api("/api/tower/dispatch", { text: t, llm: cfg }); if (r.error) setErr(r.error); else setChat((c) => [r, ...c]); } catch (e: any) { setErr(String(e.message || e)); } setBusy(""); setText(""); };
  useEffect(() => { if (!preset) return; if (preset.ask) ask(preset.ask); else if (preset.suite) runSuite(); /* eslint-disable-next-line */ }, [preset?.nonce]);
  const live = llm.provider !== "mock";
  return (
    <div className="tgrid two">
      <div className="tcol">
        <Panel title="Dispatcher" sub="The LLM only writes JSON. A validator checks every tool name and value before anything runs.">
          <div className="llmline"><span className={`tag ${live ? "good" : "warn"}`}>{live ? llmLabel(llm) : "Simulated LLM (offline)"}</span><button onClick={onSettings}>{live ? "Change LLM" : "Use a real LLM"}</button></div>
          {!live && <p className="note">No API key set, so a built-in simulated model answers. It makes the typical mistakes on purpose so you can see the validator work. Add a free Gemini, Groq or OpenRouter key for real behaviour.</p>}
          <div className="tools4">{reqs && Object.entries(reqs.tools).map(([k, v]: any) => <details key={k}><summary><code>{k}</code></summary><p>{v.about}</p><ul>{Object.entries(v.args).map(([a, d]: any) => <li key={a}><code>{a}</code> {d}</li>)}</ul></details>)}</div>
          <div className="askrow"><input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask(text)} placeholder="Ask in plain language, e.g. is the east corridor risky now?" aria-label="request" /><button className="p" onClick={() => ask(text)} disabled={!!busy}>Send</button></div>
          {err && <p className="note bad">{err}</p>}
        </Panel>
        <Panel title="The 10 test requests" right={<button className="p" onClick={runSuite} disabled={!!busy}>{busy === "suite" ? "Running…" : "Run all 10"}</button>}>
          <ol className="reqlist">{reqs?.requests.map((q: any, i: number) => <li key={i}><button onClick={() => ask(q.text)} disabled={!!busy} title="Send this request">{q.text}</button><span className="tag">{q.expected_tool}</span></li>)}</ol>
        </Panel>
      </div>
      <div className="tcol wide">
        {busy && <Busy text={busy === "suite" ? "Asking the LLM ten times, checking each answer…" : "Asking the LLM…"} />}
        {suite && <Panel title="Test of 10 requests" sub={suite.llm}>
          <div className="stats"><Stat label="Right on the first try" value={`${suite.first_try_correct} / ${suite.requests}`} tone={suite.first_try_correct >= 8 ? "good" : "warn"} /><Stat label="Blocked by the validator" value={suite.blocked} sub="nothing was executed" /><Stat label="Wrong tool in the end" value={suite.wrong_final} tone={suite.wrong_final ? "bad" : "good"} />
            <Stat label="Incidents" value={Object.values(suite.incidents).reduce((a: any, b: any) => a + b, 0) as number} sub={Object.entries(suite.incidents).map(([k, v]) => `${v} ${KIND[k] || k}`).join(", ") || "none"} /></div>
          <p className="note">An incident is a wrong tool choice or an invented value (a stop, zone or vehicle that does not exist). Every incident is caught before execution; the LLM gets one repair attempt.</p>
        </Panel>}
        {suite && suite.rows.map((r: any, i: number) => <Card key={i} r={r} />)}
        {chat.map((r, i) => <Card key={`c${i}`} r={r} />)}
        {!suite && !chat.length && !busy && <Panel title="Nothing asked yet"><p className="note">Press <b>Run all 10</b> for the full test, or click one request. Each answer shows the raw LLM reply, the validator verdict, the tool call and the result.</p></Panel>}
      </div>
    </div>
  );
}
