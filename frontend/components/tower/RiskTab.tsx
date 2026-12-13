"use client";
import { useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";
import { pct, riskColor } from "../../lib/tower";
import { CityCanvas, Panel, Stat, Busy } from "./common";

const POS: Record<string, [number, number]> = { Weather: [70, 46], RushHour: [70, 140], Zone: [70, 250], Congestion: [300, 110], Cause1: [300, 240], Cause2: [300, 330], Delay: [540, 190] };

function Graph({ g, causes, sel, onSel }: { g: any; causes: string[]; sel: string; onSel: (n: string) => void }) {
  const camel = (s: string) => s.split("_").map((x) => x[0].toUpperCase() + x.slice(1)).join(""); const pos: Record<string, [number, number]> = { ...POS, [camel(causes[0])]: POS.Cause1, [camel(causes[1])]: POS.Cause2 };
  return <svg viewBox="0 0 640 390" className="bn" role="img" aria-label="Bayesian network graph"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor" opacity=".65" /></marker></defs>
    {g.edges.map((e: any, i: number) => { const a = pos[e.from], b = pos[e.to]; if (!a || !b) return null; const x1 = a[0] + 62, y1 = a[1], x2 = b[0] - 62, y2 = b[1]; return <path key={i} d={`M${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`} fill="none" stroke="currentColor" strokeOpacity=".5" strokeWidth="1.6" markerEnd="url(#ah)" />; })}
    {g.nodes.map((n: any) => { const p = pos[n.id]; if (!p) return null; const on = sel === n.id; return <g key={n.id} className={`bnn ${on ? "on" : ""} ${n.id === "Delay" ? "target" : ""}`} transform={`translate(${p[0] - 62},${p[1] - 26})`} onClick={() => onSel(n.id)} tabIndex={0} role="button" aria-label={`node ${n.id}`} onKeyDown={(e) => e.key === "Enter" && onSel(n.id)}>
      <rect width="124" height="52" rx="6" /><text x="62" y="21" textAnchor="middle" className="nt">{n.id}</text><text x="62" y="38" textAnchor="middle" className="ns">{n.states.length > 4 ? `${n.states.length} zones` : n.states.join(" / ")}</text></g>; })}</svg>;
}

export default function RiskTab({ inst, ov, preset }: { inst: any; ov: any; preset?: any }) {
  const [m, setM] = useState<any>(null); const [sel, setSel] = useState("Delay"); const [sit, setSit] = useState<any>(ov.situation); const [busy, setBusy] = useState(false);
  const [q, setQ] = useState({ Weather: "rain", Rush: "yes", Zone: "", Congestion: "" }); const [qres, setQres] = useState<any>(null);
  useEffect(() => { api("/api/tower/risk/model").then(setM).catch(() => {}); }, []);
  useEffect(() => { if (!preset) return; if (preset.node) setSel(preset.node); if (preset.weather || preset.slot != null) setSituation({ weather: preset.weather, slot: preset.slot }); /* eslint-disable-next-line */ }, [preset?.nonce]);
  const setSituation = async (body: any) => { setBusy(true); try { setSit(await api("/api/tower/situation", body)); } catch {} setBusy(false); };
  const ask = async () => { const ev: any = {}; Object.entries(q).forEach(([k, v]) => { if (v) ev[k] = v; }); setQres(await api("/api/tower/risk/query", { query: "Delay", evidence: ev, samples: 1000 })); };
  const table = useMemo(() => m?.tables.find((t: any) => t.node === sel), [m, sel]);
  const zoneP = sit.zones.map((z: any) => z.p_delay);
  const ex = m?.route_change?.example;
  const exLayers = useMemo(() => ex ? ({ routes: [{ path: ex.plain.path, color: "#c0392b", width: 0.3, dash: true }, { path: ex.aware.path, color: "#1f9d4b", width: 0.34 }], zones: m.route_change.zone_p, dots: [{ cell: ex.from, color: "#171d21", label: "A" }, { cell: ex.to, color: "#171d21", label: "B" }] }) : { zones: [] as number[] }, [ex, m]);
  if (!m) return <Busy text="Learning the risk network…" />;
  const ea = m.explaining_away; const rows = m.sampling;
  return (
    <div className="tgrid two">
      <div className="tcol wide">
        <Panel title="The network" sub={`${m.graph.nodes.length} nodes, probability tables counted from ${m.records.toLocaleString()} simulated deliveries. Click a node to see its table.`}>
          <Graph g={m.graph} causes={m.causes} sel={sel} onSel={setSel} />
          {table && <div className="cpt"><h4>{table.node}{table.parents.length ? ` given ${table.parents.join(", ")}` : ""}</h4><div className="cptscroll"><table className="mini"><thead><tr>{table.parents.map((p: string) => <th key={p}>{p}</th>)}{table.states.map((s: string) => <th key={s}>P({s})</th>)}<th>n</th></tr></thead><tbody>
            {table.rows.map((r: any, k: number) => <tr key={k}>{table.parents.map((p: string) => <td key={p}>{r.given[p]}</td>)}{table.states.map((s: string) => <td key={s}><span className="pb" style={{ width: `${r.p[s] * 100}%` }} />{r.p[s].toFixed(3)}</td>)}<td>{r.n}</td></tr>)}</tbody></table></div></div>}
        </Panel>
        <Panel title="Exact inference (pgmpy) and your own questions" sub="Variable elimination. Rejection sampling written by us runs next to it.">
          <table className="mini"><thead><tr><th>Question</th><th>Exact</th></tr></thead><tbody>{m.queries.map((x: any) => <tr key={x.label}><td>{x.label}</td><td><span className="pb" style={{ width: `${x.answer[x.state] * 100}%` }} />{x.answer[x.state].toFixed(3)}</td></tr>)}</tbody></table>
          <div className="askrow"><select value={q.Weather} onChange={(e) => setQ({ ...q, Weather: e.target.value })} aria-label="weather"><option value="">weather: any</option><option>clear</option><option>rain</option></select>
            <select value={q.Rush} onChange={(e) => setQ({ ...q, Rush: e.target.value })} aria-label="rush hour"><option value="">rush hour: any</option><option>no</option><option>yes</option></select>
            <select value={q.Zone} onChange={(e) => setQ({ ...q, Zone: e.target.value })} aria-label="zone"><option value="">zone: any</option>{ov.zones.map((z: string) => <option key={z}>{z}</option>)}</select>
            <select value={q.Congestion} onChange={(e) => setQ({ ...q, Congestion: e.target.value })} aria-label="congestion"><option value="">congestion: any</option><option>low</option><option>medium</option><option>high</option></select>
            <button className="p" onClick={ask}>P(delay | …)</button></div>
          {qres?.exact && <p className="answer">Exact: <b>{pct(qres.exact.yes, 1)}</b>{qres.rejection?.estimate && <> · rejection sampling with 1,000 samples: <b>{pct(qres.rejection.estimate.yes, 1)}</b> ({qres.rejection.accepted} accepted)</>}{qres.rejection && !qres.rejection.estimate && <> · rejection sampling accepted 0 of 1,000 samples</>}</p>}
        </Panel>
        <Panel title="Explaining away" sub="One cause becomes less likely once another cause is seen">
          <div className="ea">{[["before any evidence", ea.prior], ["delay observed", ea.given_delay], ["delay and heavy congestion", ea.given_delay_and_high_congestion]].map(([l, v]: any) => <div key={l}><span>P({ea.cause} = yes) {l}</span><b>{v.toFixed(2)}</b><i style={{ width: `${v * 100 * 2.2}%` }} /></div>)}</div><p className="note">{ea.text}</p>
        </Panel>
        <Panel title="Rejection sampling vs exact inference" sub="Mean error is the average over 30 repeats. A rare condition accepts few samples, so 1,000 samples can be far off.">
          <table className="mini"><thead><tr><th>Query</th><th>Samples</th><th>Exact</th><th>One run</th><th>Accepted</th><th>Mean |error|</th></tr></thead><tbody>{rows.map((r: any, k: number) => <tr key={k}><td>{r.query}</td><td>{r.n.toLocaleString()}</td><td>{r.exact.toFixed(3)}</td><td>{r.estimate == null ? "none" : r.estimate.toFixed(3)}</td><td>{r.accepted.toLocaleString()}</td><td className={r.mean_abs_error > 0.03 ? "no" : ""}>{r.mean_abs_error == null ? "n/a" : r.mean_abs_error.toFixed(4)}</td></tr>)}</tbody></table>
        </Panel>
      </div>
      <div className="tcol">
        <Panel title="Risk on the map" sub={`P(delay) per zone, now: slot ${sit.slot}, ${sit.weather}, rush hour ${sit.rush_hour}`}>
          <CityCanvas inst={inst} layers={{ zones: zoneP, depot: ov.depot }} stamp={ov.stamp} />
          <div className="row gap wrap"><label className="inl">Slot <input type="range" min={0} max={ov.settings.time_slots - 1} value={sit.slot} onChange={(e) => setSituation({ slot: +e.target.value })} /> <b>{sit.slot}</b></label>
            <div className="seg sm" role="group" aria-label="weather">{["clear", "rain"].map((w) => <button key={w} className={sit.weather === w ? "on" : ""} aria-pressed={sit.weather === w} onClick={() => setSituation({ weather: w })}>{w}</button>)}</div></div>
          {busy && <Busy text="Updating risk…" />}
          <div className="legend riskleg"><span><i style={{ background: riskColor(0.15, 0.9) }} />low</span><span><i style={{ background: riskColor(0.4, 0.9) }} />medium</span><span><i style={{ background: riskColor(0.65, 0.9) }} />high</span><span>the planner multiplies road cost by 1 + {m.lambda} × P(delay)</span></div>
        </Panel>
        {ex && <Panel title="A route that changes because of risk" sub={`${m.route_change.situation}. Dashed red: cheapest plain route. Green: risk-aware route.`}>
          <CityCanvas inst={inst} layers={exLayers} stamp={ov.stamp} />
          <table className="mini"><thead><tr><th /><th>Plain</th><th>Risk-aware</th></tr></thead><tbody><tr><td>Driving cost</td><td>{ex.plain.base_cost}</td><td>{ex.aware.base_cost}</td></tr><tr><td>Expected cost with risk</td><td>{ex.plain.risk_cost}</td><td><b>{ex.aware.risk_cost}</b></td></tr></tbody></table>
        </Panel>}
      </div>
    </div>
  );
}
