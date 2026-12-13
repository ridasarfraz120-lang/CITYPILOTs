"use client";
import React, { useEffect, useRef, useState } from "react";
import { api, ALGS, HEURS, TERRAIN_LABEL } from "../../lib/api";
import { BarChart, ErrorLine, Histogram, StackedBar } from "./charts";

const TCOL: Record<number, string> = { 0: "#4b5563", 1: "#8b6b43", 2: "#5aa34c", 3: "#e3cf94", 4: "#7a5538", 5: "#2f78c4", 6: "#b5543f" };

// ------------------------------------------------------------------ Route & stops
export function RoutePanel({ plan, G, status, order, setOrder, enforce, setEnforce, nStops }: any) {
  const parts = (() => { if (!plan?.cells?.length || !G) return []; const c: Record<number, number> = {}; plan.cells.slice(1).forEach((p: number[]) => { const t = G.T[p[0] * G.N + p[1]]; c[t] = (c[t] || 0) + 1; }); return Object.entries(c).map(([t, v]) => ({ label: TERRAIN_LABEL[+t], value: v as number, color: TCOL[+t] })); })();
  const dl: Record<number, any> = {}; (plan?.deliveries || []).forEach((d: any) => (dl[d.stop] = d));
  return (
    <div className="split">
      <div>
        <h4>Stops</h4>
        <table><thead><tr><th>stop</th><th>cell</th><th>status</th><th>planned step</th><th>cost at delivery</th></tr></thead>
          <tbody>{Array.from({ length: nStops }).map((_, j) => { const d = dl[j + 1], s = status(j); return <tr key={j}><td>{j + 1}</td><td>{G ? `${Math.floor(G.stops[j] / G.N)},${G.stops[j] % G.N}` : ""}</td><td className={s === "delivered" ? "ok" : ""}>{s}</td><td>{d ? d.step : "–"}</td><td>{d ? d.cost : "–"}</td></tr>; })}</tbody></table>
        <h4>Route terrain mix ({plan?.moves ?? 0} moves)</h4>{parts.length ? <StackedBar parts={parts} /> : <span className="mu">Plan first.</span>}
      </div>
      <div>
        <h4>Delivery order constraint</h4>
        <p className="mu">Tell the planner which stops must be delivered first (“deliver stop 3 first”). Other stops wait until the list is complete.</p>
        <div className="chips">{Array.from({ length: nStops }).map((_, j) => <button key={j} className="chip" disabled={order.includes(j + 1)} onClick={() => setOrder([...order, j + 1])}>+ stop {j + 1}</button>)}<button className="chip" onClick={() => setOrder([])}>clear</button></div>
        <div style={{ margin: "8px 0" }}>{order.length ? order.map((o: number, i: number) => <span key={o} className="badge" style={{ marginRight: 6 }}>{i + 1}. stop {o} <a style={{ cursor: "pointer" }} onClick={() => setOrder(order.filter((x: number) => x !== o))}>✕ </a></span>) : <span className="mu">no order set</span>}{order.length > 0 && <span className="mu"> → then the rest</span>}</div>
        <label className="inl"><input type="checkbox" checked={enforce} onChange={(e) => setEnforce(e.target.checked)} /> enforce this order when planning</label>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Duel: two algorithms race over the same map
export function DuelPanel({ getG, body, say }: any) {
  const [a, setA] = useState({ alg: "astar", heur: "ours" }), [b, setB] = useState({ alg: "ucs", heur: "ours" }); const [res, setRes] = useState<any>(null); const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(0); const [playing, setPlaying] = useState(false);
  const ca = useRef<HTMLCanvasElement>(null), cb = useRef<HTMLCanvasElement>(null), pr = useRef(0), ctxs = useRef<any>({});
  async function start() {
    const G = getG(); if (!G) return; setBusy(true);
    try {
      const [ra, rb] = await Promise.all([api("/api/plan", body({ algorithm: a.alg, heuristic: a.heur, explore: true })), api("/api/plan", body({ algorithm: b.alg, heuristic: b.heur, explore: true }))]);
      const cs = Math.max(6, Math.floor(400 / G.N)); ctxs.current = { cs, bg: window.CityMap.renderBase(G, cs, { night: false }) };
      for (const c of [ca.current, cb.current]) if (c) { c.width = G.N * cs; c.height = G.N * cs; }
      setRes({ ra, rb }); pr.current = 0; setProg(0); setPlaying(true);
    } catch { say("duel failed – check the API"); } finally { setBusy(false); }
  }
  useEffect(() => {
    if (!res || !playing) return; let raf = 0; const G = getG(), total = Math.max(res.ra.explored.length, res.rb.explored.length), step = Math.max(1, Math.round(total / 160));
    const frame = (now: number) => {
      pr.current = Math.min(total, pr.current + step); setProg(pr.current);
      for (const [c, r] of [[ca.current, res.ra], [cb.current, res.rb]] as any) {
        if (!c) continue; const k = Math.min(pr.current, r.explored.length), done = pr.current >= r.explored.length;
        window.CityMap.draw(c.getContext("2d"), G, ctxs.current.bg, ctxs.current.cs, now, { explored: new Set(r.explored.slice(0, k)), path: done ? r.cells.map((p: number[]) => p[0] * G.N + p[1]) : [], agent: G.start, cars: false, delivered: 0 });
      }
      if (pr.current < total) raf = requestAnimationFrame(frame); else setPlaying(false);
    }; raf = requestAnimationFrame(frame); return () => cancelAnimationFrame(raf);
  }, [res, playing]);
  const sel = (v: any, set: any) => <div className="row"><select value={v.alg} onChange={(e) => set({ ...v, alg: e.target.value })}>{ALGS.map((x) => <option key={x} value={x}>{x.toUpperCase()}</option>)}</select><select value={v.heur} onChange={(e) => set({ ...v, heur: e.target.value })}>{HEURS.map((x) => <option key={x}>{x}</option>)}</select></div>;
  const stat = (r: any, name: string) => r && <div className="mu">{name}: expanded <b>{r.nodes_expanded}</b> nodes · cost <b>{r.cost}</b> · {r.runtime_ms} ms · {Math.min(prog, r.explored.length)}/{r.explored.length} cells shown</div>;
  return (
    <div>
      <div className="split"><div><h4>Contender A</h4>{sel(a, setA)}</div><div><h4>Contender B</h4>{sel(b, setB)}</div></div>
      <div className="row" style={{ margin: "8px 0" }}><button className="p" onClick={start} disabled={busy}>{busy ? "Planning…" : "Race"}</button><span className="mu">both searches replay on the same map at the same pace – the one that finishes its expansion first did less work</span></div>
      <div className="split"><div><canvas ref={ca} style={{ width: "100%", borderRadius: 10, background: "#000" }} />{res && stat(res.ra, "A")}</div><div><canvas ref={cb} style={{ width: "100%", borderRadius: 10, background: "#000" }} />{res && stat(res.rb, "B")}</div></div>
      {res && !playing && <p><b>Verdict:</b> {res.ra.nodes_expanded === res.rb.nodes_expanded ? "same work" : res.ra.nodes_expanded < res.rb.nodes_expanded ? `A expanded ${(res.rb.nodes_expanded / Math.max(1, res.ra.nodes_expanded)).toFixed(1)}× fewer nodes` : `B expanded ${(res.ra.nodes_expanded / Math.max(1, res.rb.nodes_expanded)).toFixed(1)}× fewer nodes`}; cost A {res.ra.cost} vs B {res.rb.cost}{res.ra.cost !== res.rb.cost ? ` (${Math.abs(res.ra.cost - res.rb.cost)} apart – the cheaper one is optimal)` : " (equal)"}.</p>}
    </div>
  );
}

// ------------------------------------------------------------------ Heuristic lab
export function HeuristicPanel({ body, field, setField, heur, auto = false, onConsumed }: any) {
  const [tab, setTab] = useState<any>(null); const [busy, setBusy] = useState(""); const [which, setWhich] = useState(heur);
  async function runTable() { setBusy("table"); try { setTab(await api("/api/heuristics", body())); } finally { setBusy(""); } }
  useEffect(() => { if (auto) { onConsumed?.(); runTable(); } }, [auto]);
  return (
    <div>
      <div className="row"><button className="p" disabled={!!busy} onClick={runTable}>{busy === "table" ? "Computing…" : "Heuristic table"}</button>
        <select value={which} onChange={(e) => setWhich(e.target.value)} style={{ width: 190 }}>{HEURS.concat(["ours_no_entry_term", "ours_unscaled"]).map((h) => <option key={h}>{h}</option>)}</select>
        <button disabled={!!busy} onClick={async () => { setBusy("field"); try { const f = await api("/api/heuristic_field", body({ heuristic: which })); setField(f); } finally { setBusy(""); } }}>Show h(cell) on the map</button>
        {field && <button onClick={() => setField(null)}>hide field</button>}</div>
      <p className="mu"><b>Proof sketch (ours):</b> h = c<sub>min</sub>·(MST(remaining stops) + distance to the nearest remaining stop). Any plan first enters some remaining stop (≥ c<sub>min</sub>·d<sub>min</sub>) and then visits all others, which needs a connected set spanning them (≥ c<sub>min</sub>·MST); the two parts are disjoint, so h ≤ h*. Twists only add cost or remove moves.</p>
      {field && <p className="mu">Map overlay: h for an agent standing in each cell (nothing delivered), heuristic <b>{field.heuristic}</b>, max {Math.round(field.max)}. Blue = small, red = large – it should grow away from the stops.</p>}
      {tab && <>
        <div className="split"><div><h4>Tightness at the depot (h / optimal cost; ≤ 1 ⇒ admissible there)</h4><BarChart items={tab.rows.map((r: any) => ({ label: r.heuristic, value: r.tightness, color: r.admissible_at_start ? "#22c55e" : "#ef4444" }))} /></div>
          <div><h4>A* nodes expanded with each heuristic</h4><BarChart log items={tab.rows.map((r: any) => ({ label: r.heuristic, value: r.nodes, color: "#2563eb" }))} /></div></div>
        <table><thead><tr><th>heuristic</th><th>h(depot)</th><th>optimal</th><th>tightness</th><th>admissible</th><th>A* cost</th><th>nodes</th><th>ms</th><th>consistency violations</th></tr></thead>
          <tbody>{tab.rows.map((r: any) => <tr key={r.heuristic}><td>{r.heuristic}</td><td>{r.h_start}</td><td>{r.optimal}</td><td>{r.tightness}</td><td className={r.admissible_at_start ? "ok" : "bad"}>{r.admissible_at_start ? "✔ " : "✖ "}</td><td className={r.astar_cost > r.optimal ? "bad" : ""}>{r.astar_cost}</td><td>{r.nodes}</td><td>{r.ms}</td><td className={r.violations ? "bad" : "ok"}>{r.violations}/{r.checked}</td></tr>)}</tbody></table>
        <p className="mu">{tab.stamp} · fuel twist ignored here (it only enlarges the state space)</p></>}
    </div>
  );
}

// ------------------------------------------------------------------ Monte Carlo
export function MonteCarloPanel({ body, slip, auto = false, autoSlip = 0.5, onVisits, onConsumed }: any) {
  const [runs, setRuns] = useState(20); const [res, setRes] = useState<any>(null); const [busy, setBusy] = useState(false); const [sel, setSel] = useState(0); const [err, setErr] = useState("");
  async function go(slips: number[]) { setBusy(true); setErr(""); try { const r = await api("/api/montecarlo", { ...body(), runs, slips }); if (r.error) { setErr(r.error); setRes(null); } else { setRes(r); setSel(0); } } catch { setErr("request failed"); } finally { setBusy(false); } }
  useEffect(() => { if (auto) { onConsumed?.(); go([autoSlip]); } }, [auto]);
  const rows = res?.rows || [];
  return (
    <div>
      <div className="row"><label className="inl">runs per point <input type="number" min={3} max={60} value={runs} onChange={(e) => setRuns(+e.target.value)} style={{ width: 70 }} /></label>
        <button className="p" disabled={busy} onClick={() => go([0, 0.1, 0.2, 0.3, 0.4, 0.5])}>{busy ? "Simulating…" : "Slip sweep 0 → 0.5"}</button><button disabled={busy} onClick={() => go([slip])}>Only slip {slip.toFixed(2)}</button></div>
      <p className="mu">Executes the plan with slips and replanning <i>runs</i> times per slip value (no rival), same logic as the LangGraph <code>simulate</code> tool. Uses the planner, twists, avoid-mud and order chosen on the left.</p>
      {err && <p className="bad">{err}</p>}
      {rows.length > 0 && <>
        <div className="split"><div><h4>Mean cost ± 95% CI vs slip</h4><ErrorLine xLabel="slip probability" yLabel="cost" rows={rows.map((r: any) => ({ x: r.slip, y: r.mean_cost, lo: r.mean_cost - r.ci95, hi: r.mean_cost + r.ci95 }))} /></div>
          <div><h4>Replans per run vs slip</h4><ErrorLine color="#a855f7" xLabel="slip probability" yLabel="replans" rows={rows.map((r: any) => ({ x: r.slip, y: r.mean_replans }))} /></div></div>
        <table><thead><tr><th>slip</th><th>runs</th><th>cost (mean ± CI)</th><th>slips</th><th>replans</th><th>completed</th></tr></thead><tbody>{rows.map((r: any, i: number) => <tr key={i} onClick={() => setSel(i)} style={{ cursor: "pointer", background: i === sel ? "var(--pn2)" : "" }}><td>{r.slip}</td><td>{r.runs}</td><td>{r.mean_cost.toFixed(1)} ± {r.ci95.toFixed(1)}</td><td>{r.mean_slips.toFixed(1)}</td><td>{r.mean_replans.toFixed(1)}</td><td>{Math.round(r.completed * 100)}%</td></tr>)}</tbody></table>
        <h4>Cost distribution at slip {rows[sel]?.slip} (click a row)</h4><Histogram values={rows[sel]?.costs || []} />
        <div className="row" style={{ marginTop: 8 }}><button onClick={() => onVisits?.(rows[sel].visits, rows[sel].slip)}>Show where the agent travels at slip {rows[sel]?.slip} on the map</button><button onClick={() => onVisits?.(null, 0)}>hide</button></div>
        {res.truncated && <p className="bad">Stopped early after 40 s – results use fewer runs.</p>}{res.ignored?.length > 0 && <p className="mu">Note: the {res.ignored.join(", ")} twist was ignored here (it multiplies the state space; hundreds of replans would take minutes). Use the left-hand run for fuel.</p>}<p className="mu">{res.stamp}</p></>}
    </div>
  );
}

// ------------------------------------------------------------------ Part A: world model
export function WorldPanel() {
  const [w, setW] = useState<any>(null);
  useEffect(() => { api("/api/world").then(setW).catch(() => {}); }, []);
  if (!w) return <span className="mu">Loading Part A …</span>;
  const b = w.benchmark;
  return (
    <div className="split">
      <div>
        <h4>Vectorised cost map vs Python loop</h4>
        <BarChart items={[{ label: "pure-Python loop", value: b.loop_ms, color: "#f59e0b" }, { label: "NumPy lookup", value: b.vectorised_ms, color: "#22c55e" }]} unit=" ms" height={90} />
        <p><b>Speed-up ×{Math.round(b.speedup)}</b> on a {b.grid_shape.join("×")} tiling <span className="mu">(outputs asserted equal)</span></p>
        <h4>PEAS</h4><table><tbody>{Object.entries(w.peas).map(([k, v]: any) => <tr key={k}><td><b>{k}</b></td><td style={{ textAlign: "left" }}>{v}</td></tr>)}</tbody></table>
      </div>
      <div>
        <h4>Environment classification</h4><table><tbody>{w.env.map((r: string[]) => <tr key={r[0]}><td><b>{r[0]}</b></td><td style={{ textAlign: "left" }}>{r[1]}</td></tr>)}</tbody></table>
        <h4>Agent type</h4><p>{w.agent_type}</p><p className="mu">{w.stamp}</p>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Part B memory lab + Part E scenario experiments
export function ExperimentsPanel({ auto = false, onConsumed }: any) {
  const [mem, setMem] = useState<any>(null); const [limit, setLimit] = useState<number | null>(null); const [scn, setScn] = useState<any>(null); const [n, setN] = useState(10); const [busy, setBusy] = useState("");
  async function runMem(l: number | null = limit) { setBusy("mem"); try { setMem(await api("/api/memory_lab", { limit: l })); } finally { setBusy(""); } }
  async function runScn() { setBusy("scn"); try { setScn(await api("/api/scenarios", { n, size: 14 })); } finally { setBusy(""); } }
  useEffect(() => { if (auto) { onConsumed?.(); runMem(null); } }, [auto]);
  return (
    <div>
      <h4>IDS vs A* under a memory limit (Part B)</h4>
      <div className="row"><label className="inl">A* may store <b>{limit ?? "½ of needed"}</b> states <input type="range" min={4} max={60} value={limit ?? 11} onChange={(e) => setLimit(+e.target.value)} /></label><button className="p" disabled={!!busy} onClick={() => runMem()}>{busy === "mem" ? "Running…" : "Run memory lab"}</button><button onClick={() => { setLimit(null); }}>auto limit</button></div>
      {mem && <><div className="split"><div><BarChart items={mem.rows.map((r: any, i: number) => ({ label: r.name, value: r.stored, color: r.aborted ? "#ef4444" : ["#2563eb", "#ef4444", "#22c55e"][i] }))} unit=" states" height={100} /><span className="mu">states kept in memory</span></div>
        <div><BarChart log items={mem.rows.map((r: any, i: number) => ({ label: r.name, value: r.nodes, color: ["#2563eb", "#ef4444", "#22c55e"][i] }))} unit=" nodes" height={100} /><span className="mu">nodes expanded (IDS pays with repeated work)</span></div></div>
        <table><thead><tr><th>algorithm</th><th>solved</th><th>cost</th><th>nodes</th><th>stored states</th><th>peak KB</th><th>ms</th></tr></thead><tbody>{mem.rows.map((r: any) => <tr key={r.name}><td>{r.name}</td><td className={r.found ? "ok" : "bad"}>{r.aborted ? "✖ aborted (memory)" : r.found ? "✔ " : "✖ "}</td><td>{r.cost ?? "–"}</td><td>{r.nodes}</td><td>{r.stored}</td><td>{r.peak_kb}</td><td>{r.ms}</td></tr>)}</tbody></table>
        <p className="mu">A* needs {mem.needed} states on this {mem.grid.join("×")} instance; with only {mem.limit} it gives up, while IDS keeps just the current path (loop check on the path) and still finds the optimal plan. {mem.stamp}</p></>}
      <h4 style={{ marginTop: 18 }}>Scenario experiment with 95% confidence intervals (Part E)</h4>
      <div className="row"><label className="inl">scenarios <b>{n}</b> <input type="range" min={5} max={30} value={n} onChange={(e) => setN(+e.target.value)} /></label><button className="p" disabled={!!busy} onClick={runScn}>{busy === "scn" ? "Running scenarios…" : "Run experiment"}</button><span className="mu">14×14 generated cities, 4 stops, seeded from the CMS IDs</span></div>
      {scn && <><div className="split"><div><h4>Nodes expanded (mean ± CI)</h4><BarChart log items={scn.rows.map((r: any, i: number) => ({ label: r.configuration, value: r.nodes, err: r.nodes_ci, color: ["#64748b", "#2563eb", "#7c3aed", "#f59e0b", "#14b8a6", "#ec4899"][i] }))} /></div>
        <div><h4>Plan cost (mean ± CI)</h4><BarChart items={scn.rows.map((r: any, i: number) => ({ label: r.configuration, value: r.cost, err: r.cost_ci, color: ["#64748b", "#2563eb", "#7c3aed", "#f59e0b", "#14b8a6", "#ec4899"][i] }))} /></div></div>
        <table><thead><tr><th>configuration</th><th>solved</th><th>nodes</th><th>ms</th><th>cost</th></tr></thead><tbody>{scn.rows.map((r: any) => <tr key={r.configuration}><td>{r.configuration}</td><td>{r.solved}/{scn.scenarios}</td><td>{r.nodes.toFixed(0)} ± {r.nodes_ci.toFixed(0)}</td><td>{r.ms.toFixed(1)} ± {r.ms_ci.toFixed(1)}</td><td>{r.cost.toFixed(1)} ± {r.cost_ci.toFixed(1)}</td></tr>)}</tbody></table>
        <p className="mu">Greedy returned a suboptimal plan in {scn.greedy_suboptimal}/{scn.scenarios} scenarios (it ignores g). {scn.truncated ? "Stopped early after 40 s. " : ""}{scn.stamp}</p></>}
    </div>
  );
}

// ------------------------------------------------------------------ Viva mode
export const VIVA: { key: string; q: string; a: string; go: string }[] = [
  { key: "admissible", q: "Why is your heuristic admissible (and consistent)?", a: "Any plan enters some remaining stop first (≥ nearest-stop distance) and then spans all others (≥ MST); the parts are disjoint and every step costs ≥ c_min. Consistency is checked on every explored transition – ours has 0 violations, MST-with-agent does not.", go: "Heuristic lab → table" },
  { key: "slip", q: "What breaks when the slip probability becomes 0.5?", a: "Half of the moves are not the planned ones, so each replan restarts closer to the rival and the deterministic game tree overestimates safe moves: cost and replans climb steeply, win rate falls.", go: "Monte Carlo at slip 0.5 (+ map of visited cells)" },
  { key: "pruning", q: "Why does pruning save fewer nodes with a worse move ordering?", a: "Alpha-Beta only cuts when an earlier sibling already refutes the rest. If the evaluation ranks the best move late, the cutoff comes late and few nodes are saved; our ordering tries the best-evaluated child first.", go: "Rival game → pruning table + 30 games" },
  { key: "memory", q: "How does IDS behave under a memory limit compared with A*?", a: "A* must remember every generated state and aborts when the limit is smaller than its frontier; IDS keeps only the current path (loop check on the path) so memory is O(depth), paid for with repeated expansions.", go: "Experiments lab → memory lab" },
  { key: "optimal", q: "Show that A* with your heuristic is optimal and cheaper than the baselines.", a: "All admissible planners return the same cost; nodes expanded differ by an order of magnitude. Greedy and the ×3 variant are faster but can return worse plans.", go: "Compare planners" },
  { key: "twists", q: "Which twist changes the state, which the cost, which the transition model?", a: "fuel: state (+fuel) and transitions (stations, no move without fuel); rush hour: state (+tick) and step cost on roads; traffic: step cost only. Switch them on and watch the gauge / clock / cost.", go: "Run with every twist on" },
  { key: "live", q: "Live change: move a stop / change slip / flip a twist and rerun.", a: "Use the Move-stop brush (click a free cell), the slip slider or the twist chips; the backend and every planner see the change instantly. Re-plan with P.", go: "Activate the Move-stop-1 brush" },
  { key: "llm", q: "Why did the LLM fail on request 14 (fuel capacity 30)?", a: "The numeric constraint must be copied into fuel_capacity and the fuel twist must be enabled; without validation it is often dropped, so the plan is optimal for the wrong problem. The validator rejects calls whose arguments miss what the request says.", go: "Dispatcher: request 14 raw vs validated" },
  { key: "partA", q: "PEAS, environment classification, why simple reflex fails?", a: "See the World tab: fully observable, stochastic (slip), sequential, dynamic (rival, rush hour), discrete, multi-agent. Utility-based agent because routes trade cost, fuel and the rival.", go: "World (Part A)" },
];

export function VivaPanel({ onGo }: { onGo: (k: string) => void }) {
  return (
    <div>
      <p className="mu">Likely viva questions with a short answer – <b>Show me</b> switches to the right tool and runs it with live numbers.</p>
      {VIVA.map((v) => (
        <div key={v.key} className="card inner"><div className="row" style={{ justifyContent: "space-between" }}><b>{v.q}</b><button className="p" onClick={() => onGo(v.key)}>Show me ▶ </button></div><p style={{ margin: "6px 0 0" }}>{v.a}</p><span className="mu">→ {v.go}</span></div>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ History
export function HistoryPanel({ history, onClear }: any) {
  const csv = () => { const h = ["run", "algorithm", "heuristic", "twists", "rival", "slip", "cost", "plan_estimate", "slips", "replans", "collisions", "status"]; const lines = [h.join(",")].concat(history.map((r: any) => h.map((k) => JSON.stringify(r[k] ?? "")).join(","))); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); a.download = "run_history.csv"; a.click(); };
  if (!history.length) return <span className="mu">Finished runs appear here (algorithm, twists, rival, slip, cost, replans …) so you can compare configurations.</span>;
  return (
    <div>
      <div className="row"><button onClick={csv}>CSV</button><button onClick={onClear}>Clear</button></div>
      <BarChart items={history.slice(0, 12).reverse().map((r: any) => ({ label: `#${r.run} ${r.algorithm}`, value: r.cost, color: r.status.includes("✖ ") ? "#ef4444" : "#2563eb" }))} />
      <table><thead><tr><th>#</th><th>planner</th><th>twists</th><th>rival</th><th>slip</th><th>cost</th><th>plan est.</th><th>replans</th><th>collisions</th><th>status</th></tr></thead>
        <tbody>{history.map((r: any) => <tr key={r.run}><td>{r.run}</td><td>{r.algorithm}/{r.heuristic}</td><td>{r.twists || "none"}</td><td>{r.rival}</td><td>{r.slip}</td><td>{r.cost}</td><td>{r.plan_estimate ?? "–"}</td><td>{r.replans}</td><td>{r.collisions}</td><td>{r.status}</td></tr>)}</tbody></table>
    </div>
  );
}

// ------------------------------------------------------------------ Instance inspector + scenarios
export function InstancePanel({ inst, reload, say, saveKey = "oel-scenarios" }: any) {
  const [fresh, setFresh] = useState<any>(inst); const [list, setList] = useState<any[]>([]); const [name, setName] = useState("my scenario");
  const read = () => { try { setList(JSON.parse(localStorage.getItem(saveKey) || "[]")); } catch { setList([]); } };
  useEffect(() => { api("/api/instance").then(setFresh).catch(() => {}); read(); }, [inst]);
  if (!fresh) return null; const cnt: Record<number, number> = {}; fresh.style.flat().forEach((t: number) => { cnt[t] = (cnt[t] || 0) + 1; });
  const passable = fresh.terrain.flat().filter((c: number) => !fresh.blocked_codes.includes(c)).length, total = fresh.rows * fresh.cols;
  const dl = (obj: any, file: string) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: "application/json" })); a.download = file; a.click(); };
  const snap = () => ({ name, saved: new Date().toISOString(), rows: fresh.rows, style: fresh.style, start: fresh.start, stops: fresh.stops, stamp: fresh.stamp });
  const restore = async (sc: any) => { const r = await api("/api/instance/restore", { style: sc.style, start: sc.start, stops: sc.stops }); if (!r.ok) say(r.error); else { say(`Scenario “${sc.name}” restored`); reload(); } };
  const save = () => { const next = [snap(), ...list.filter((s) => s.name !== name)].slice(0, 12); localStorage.setItem(saveKey, JSON.stringify(next)); setList(next); say("Scenario saved in this browser"); };
  const tw = fresh.twists || {};
  return (
    <div className="split">
      <div>
        <h4>City</h4><p className="mu">{fresh.rows}×{fresh.cols} · {passable}/{total} passable ({Math.round((100 * passable) / total)}%) · instance <code>{fresh.name}</code></p>
        <BarChart items={Object.entries(cnt).map(([t, v]) => ({ label: TERRAIN_LABEL[+t], value: v as number, color: TCOL[+t] }))} height={110} />
        <h4>Costs</h4><table><tbody>{Object.entries(fresh.costs).map(([k, v]: any) => <tr key={k}><td>terrain code {k}</td><td>{v}</td></tr>)}<tr><td>blocked codes</td><td>{fresh.blocked_codes.join(", ")}</td></tr></tbody></table>
        <h4>Rival &amp; evaluation</h4><table><tbody><tr><td>rival</td><td>{fresh.rival_type} (depth {fresh.rival_depth})</td></tr><tr><td>slip</td><td>{fresh.slip}</td></tr>{Object.entries(fresh.weights).map(([k, v]: any) => <tr key={k}><td>weight {k}</td><td>{v}</td></tr>)}</tbody></table>
      </div>
      <div>
        <h4>Depot &amp; stops</h4><table><tbody><tr><td>depot</td><td>{fresh.start.join(", ")}</td></tr>{fresh.stops.map((s: number[], j: number) => <tr key={j}><td>stop {j + 1}</td><td>{s.join(", ")}</td></tr>)}</tbody></table>
        <h4>Twist configuration</h4><table><tbody><tr><td>enabled in pickle</td><td>{(tw.enabled || []).join(", ") || "–"}</td></tr><tr><td>fuel capacity / stations</td><td>{tw.fuel?.capacity} / {tw.fuel?.stations?.length}</td></tr><tr><td>rush hour</td><td>period {tw.rush_hour?.period}, rush {tw.rush_hour?.rush_length}, ×{tw.rush_hour?.road_multiplier}</td></tr><tr><td>traffic (our own twist)</td><td>extra cost on busy cells</td></tr></tbody></table>
        <h4>Scenarios (saved in this browser)</h4>
        <div className="row"><input type="text" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 1 }} /><button onClick={save}>Save</button><button onClick={() => dl(snap(), `${name.replace(/\W+/g, "_")}.json`)}>File</button></div>
        {list.map((s) => <div key={s.name} className="row" style={{ margin: "4px 0" }}><span style={{ flex: 1 }}>{s.name} <span className="mu">{s.rows}×{s.rows} · {new Date(s.saved).toLocaleString()}</span></span><button onClick={() => restore(s)}>load</button><button onClick={() => { const n = list.filter((x) => x.name !== s.name); localStorage.setItem(saveKey, JSON.stringify(n)); setList(n); }}>✕ </button></div>)}
        <label className="inl" style={{ marginTop: 6 }}>import file <input type="file" accept="application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) restore(JSON.parse(await f.text())); }} /></label>
        <h4>Export</h4><button onClick={() => dl({ ...fresh }, "instance_view.json")}>Instance as JSON</button>
      </div>
    </div>
  );
}
