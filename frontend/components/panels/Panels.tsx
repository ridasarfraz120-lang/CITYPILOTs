"use client";
import React, { useEffect, useRef, useState } from "react";
import { api, apiUrl } from "../../lib/api";
import { BarChart } from "./charts";

const COLORS = ["#64748b", "#0ea5e9", "#f59e0b", "#2563eb", "#7c3aed", "#14b8a6", "#ec4899", "#ef4444"];

export function PlanPanel({ plan, exploreK, setExploreK }: { plan: any; exploreK: number; setExploreK: React.Dispatch<React.SetStateAction<number>> }) {
  const [playing, setPlaying] = useState(false); const tm = useRef<any>(null); const total = plan?.explored?.length || 0;
  useEffect(() => { clearInterval(tm.current); if (playing) tm.current = setInterval(() => setExploreK((k: number) => { const n = k + Math.max(1, Math.round(total / 120)); if (n >= total) { setPlaying(false); return total; } return n; }), 40); return () => clearInterval(tm.current); }, [playing, total]);
  if (!plan) return <span className="mu">Press <kbd>P</kbd> (Plan) or Run.</span>;
  const rows: [string, any][] = [["found", String(plan.found)], ["cost", plan.cost], ["moves", plan.moves], ["nodes expanded", plan.nodes_expanded], ["stored states", plan.stored_states], ["runtime (ms)", plan.runtime_ms], ["peak memory (KB)", plan.peak_memory_kb]];
  return (
    <div className="split">
      <table><tbody>{rows.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>
      <div>
        <h4>Search visualiser</h4>
        {total ? <>
          <p className="mu">{plan.explored_unique} distinct cells were expanded (in this order). Scrub or play to watch the search spread over the map.</p>
          <div className="row"><button onClick={() => { setExploreK(0); setPlaying(true); }}>{playing ? "…" : "▶ Replay expansion"}</button><button onClick={() => { setPlaying(false); setExploreK(total); }}>Show all</button><button onClick={() => { setPlaying(false); setExploreK(0); }}>Hide</button></div>
          <input type="range" min={0} max={total} value={exploreK} onChange={(e) => { setPlaying(false); setExploreK(+e.target.value); }} style={{ width: "100%" }} />
          <span className="mu">{exploreK} / {total} cells</span>
        </> : <span className="mu">Re-plan to record the expansion order.</span>}
      </div>
    </div>
  );
}

export function ComparePanel({ cmp, running, onRun, onShow, auto = false, onConsumed }: { cmp: any; running: boolean; onRun: () => void; onShow: (cells: number[][], label: string) => void; auto?: boolean; onConsumed?: () => void }) {
  useEffect(() => { if (auto) { onConsumed?.(); onRun(); } }, [auto]);
  return (
    <div>
      <div className="row"><button className="p" onClick={onRun} disabled={running}>{running ? "Running all planners…" : "Compare all planners"}</button><span className="mu">uses the current twists, avoid-mud and instance</span></div>
      {cmp && <>
        <div className="split">
          <div><h4>Nodes expanded</h4><BarChart log items={cmp.rows.map((r: any, i: number) => ({ label: r.algorithm, value: r.nodes, color: COLORS[i % COLORS.length] }))} /></div>
          <div><h4>Plan cost (lower is better)</h4><BarChart items={cmp.rows.map((r: any, i: number) => ({ label: r.algorithm, value: r.cost ?? 0, color: COLORS[i % COLORS.length] }))} /></div>
        </div>
        <table><thead><tr><th>algorithm</th><th>cost</th><th>nodes</th><th>ms</th><th>KB</th><th></th></tr></thead>
          <tbody>{(() => { const best = Math.min(...cmp.rows.filter((r: any) => r.found).map((r: any) => r.cost)); return cmp.rows.map((r: any) => <tr key={r.algorithm}><td>{r.algorithm}</td><td className={r.cost > best ? "bad" : "ok"}>{r.cost}{r.cost > best ? ` (+${r.cost - best})` : " ✔ "}</td><td>{r.nodes}</td><td>{r.ms}</td><td>{r.kb}</td><td><button onClick={() => onShow(r.cells, r.algorithm)}>show route</button></td></tr>); })()}</tbody></table>
        <p className="mu">{cmp.stamp}</p>
      </>}
    </div>
  );
}

export function DispatcherPanel({ requests, onRoute, stamp, auto = false, autoText = "", llmCfg, llmLabel = "simulated", onSettings, onConsumed }: { requests: any[]; onRoute: (cells: number[][], label: string) => void; stamp: string; auto?: boolean; autoText?: string; llmCfg?: any; llmLabel?: string; onSettings?: () => void; onConsumed?: () => void }) {
  const real = llmCfg && llmCfg.provider !== "mock";
  const llmBody = () => (real ? { provider: llmCfg.provider, api_key: llmCfg.api_key || undefined, model: llmCfg.model || undefined, base_url: llmCfg.base_url || undefined, temperature: llmCfg.temperature } : undefined);
  // ---- batch evaluation as a background job (a real model needs minutes) with progress + cancel
  const [ev, setEv] = useState<any>(null); const [job, setJob] = useState<any>(null); const jid = useRef<string>(""); const poll = useRef<any>(null);
  async function startEval() {
    setEv(null); setJob({ status: "starting", i: 0, n: 20 });
    try { const r = await api("/api/jobs/dispatch_eval", { llm: llmBody(), repeats: 3 }); if (r.error) { setJob({ status: "error", error: r.error }); return; } jid.current = r.job; clearInterval(poll.current);
      poll.current = setInterval(async () => { const st = await api(`/api/jobs/${jid.current}`); setJob(st); if (st.status !== "running") { clearInterval(poll.current); if (st.result) setEv(st.result); } }, 700); }
    catch { setJob({ status: "error", error: "backend not reachable" }); }
  }
  useEffect(() => () => clearInterval(poll.current), []);
  const running = job && (job.status === "running" || job.status === "starting");
  return (
    <div>
      <div className="card inner"><b>Running single requests (prompt → LLM answer → tools → result) now has its own page.</b>
        <div className="row" style={{ marginTop: 6 }}><a href="/agent"><button className="p">Open the LLM Agent page</button></a><span className="mu">LLM: {llmLabel}</span><button onClick={onSettings || (() => {})}>LLM settings</button></div></div>
      <h4 style={{ margin: "14px 0 4px" }}>Evaluate all 20 requests at once (Part D evaluation)</h4>
      <div className="card inner">
        <div className="row"><button disabled={running} onClick={startEval}>{running ? "Evaluating…" : "Evaluate all 20 requests (official instance)"}</button>{running && <button onClick={() => api(`/api/jobs/${jid.current}/cancel`, {})}>Cancel</button>}<span className="mu">direct planner vs {real ? llmLabel : "simulated LLM"} raw vs + validation{real ? " – a real model takes a few minutes (rate limits)" : ""}</span></div>
        {running && <div><div className="gauge-bar" style={{ background: "var(--bd)", marginTop: 8 }}><div style={{ width: `${((job.i || 0) / (job.n || 20)) * 100}%`, background: "var(--ac)" }} /></div><span className="mu">request {Math.min((job.i || 0) + 1, job.n || 20)}/{job.n || 20} · {job.seconds ?? 0}s</span></div>}
        {job?.status === "error" && <p className="bad">{job.error}</p>}
        {ev && <><table><thead><tr><th>condition</th><th>success</th><th>95% CI</th><th>tool calls</th></tr></thead><tbody>{Object.entries(ev.summary).map(([k, v]: any) => <tr key={k}><td>{k}</td><td>{v.success_rate}</td><td>{v.ci95.join(" – ")}</td><td>{v.avg_tool_calls}</td></tr>)}</tbody></table>
          <BarChart items={[1, 2, 3, 4, 5].flatMap((lv) => { const rows = ev.rows.filter((r: any) => r.level === lv), m = (k: string) => rows.reduce((a: number, r: any) => a + r[k], 0) / Math.max(1, rows.length); return [{ label: `L${lv} raw`, value: m("llm_raw_success"), color: "#f59e0b" }, { label: `L${lv} valid.`, value: m("llm_validated_success"), color: "#22c55e" }]; })} unit=" success" />
          <details><summary className="mu">per-request results (wrong tool / invented args / ignored constraint)</summary><table><thead><tr><th>#</th><th>level</th><th>request</th><th>raw</th><th>validated</th><th>incidents (raw)</th></tr></thead><tbody>{ev.rows.map((r: any) => <tr key={r.id}><td>{r.id}</td><td>{r.level}</td><td style={{ textAlign: "left" }}>{r.request}</td><td className={r.llm_raw_success < 1 ? "bad" : "ok"}>{r.llm_raw_success}</td><td className={r.llm_validated_success < 1 ? "bad" : "ok"}>{r.llm_validated_success}</td><td style={{ textAlign: "left" }}>{(r.llm_raw_incidents || []).join(", ")}</td></tr>)}</tbody></table></details>
          <p className="mu">mode: {ev.mode}{ev.provider?.model ? ` · ${ev.provider.provider} / ${ev.provider.model}` : ""} · incidents {JSON.stringify(ev.incident_counts)}{ev.aborted ? " · cancelled" : ""}{ev.llm_errors?.length ? ` · LLM errors: ${ev.llm_errors.join("; ")}` : ""}</p></>}
      </div>
      <p className="mu">Sense = Observation · Reason = Thought + validator · Act = tool call. {stamp}</p>
    </div>
  );
}

function T({ rows, cols }: { rows: any[]; cols: [string, string][] }) {
  return <table><thead><tr>{cols.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{cols.map(([k]) => <td key={k}>{typeof r[k] === "object" ? JSON.stringify(r[k]) : String(r[k])}</td>)}</tr>)}</tbody></table>;
}

export function ResultsPanel({ results, onLoad }: { results: any; onLoad: () => void }) {
  useEffect(() => { if (!results) onLoad(); }, []);
  if (!results) return <span className="mu">Loading results.json …</span>;
  if (results.error) return <span className="bad">{results.error}</span>;
  const E = results.E, C = results.C, D = results.D;
  return (
    <div>
      <p className="mu">{results.stamp} · generated in {results.runtime_seconds}s by <code>python run_all.py</code></p>
      <h4>{E.n_scenarios} scenarios per configuration — mean ± 95% CI</h4>
      <T rows={E.scenario_table} cols={[["configuration", "configuration"], ["solved", "solved"], ["nodes", "nodes"], ["runtime_ms", "ms"], ["cost", "cost"]]} />
      <h4>Ablation</h4><T rows={E.ablation.map((a: any) => ({ ...a, nodes: `${a.nodes_mean.toFixed(1)} ± ${a.ci95.toFixed(1)}` }))} cols={[["variant", "variant"], ["nodes", "nodes"], ["vs_full_pct", "vs full %"]]} />
      <h4>Pruning (instance window)</h4><T rows={C.pruning} cols={[["depth", "depth"], ["minimax_nodes", "Minimax"], ["alphabeta_no_ordering", "AB no order"], ["alphabeta_our_ordering", "AB our order"], ["saved_pct_our_ordering", "saved %"]]} />
      <h4>Games (30 each, Wilson 95% CI)</h4><T rows={[...C.games, ...C.rival_types]} cols={[["setting", "setting"], ["win_rate", "win"], ["win_ci", "win CI"], ["loss_rate", "loss"], ["avg_turns", "turns"], ["avg_slips_replans", "replans"]]} />
      {results.B?.twist_table && <><h4>Our three twists on the city – A* optimal? and execution under slip with replanning</h4><T rows={results.B.twist_table.map((r: any) => ({ ...r, optimal: r["A*_optimal"] ? "✔ " : "✖ ", sim: `${r.sim_cost_mean} ± ${r.sim_cost_ci95}` }))} cols={[["twist", "twist"], ["A*_cost", "A* cost"], ["UCS_cost", "UCS cost"], ["optimal", "A* = UCS"], ["A*_nodes", "A* nodes"], ["sim", "sim cost (slip .15)"], ["replans", "replans"], ["completed_pct", "done %"]]} /></>}
      {results.C_replan && <><h4>Extra cost caused by replanning (delivery, no rival)</h4><T rows={results.C_replan} cols={[["slip", "slip"], ["cost_mean", "cost"], ["cost_ci95", "± 95% CI"], ["extra_cost_vs_no_slip", "extra vs no slip"], ["replans", "replans"], ["slips", "slips"]]} /></>}
      <h4>Dispatcher ({D.mode})</h4><T rows={Object.entries(D.summary).map(([k, v]: any) => ({ k, ...v }))} cols={[["k", "condition"], ["success_rate", "success"], ["ci95", "95% CI"], ["avg_tool_calls", "tool calls"]]} />
      <h4>Figures</h4>
      <div className="figs">{["fig_city_route", "fig_city_nodes", "fig_twists", "fig_replanning", "fig_ablation_nodes", "fig_pruning", "fig_slip_sweep", "fig_dispatcher"].map((f) => <img key={f} src={apiUrl(`/figures/${f}.png`)} alt={f} />)}</div>
    </div>
  );
}
