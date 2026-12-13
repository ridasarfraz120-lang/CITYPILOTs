"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { pct } from "../../lib/tower";
import { Panel, Busy, CIBar } from "./common";

const COLS: Record<string, string> = { C0: "#8b95a1", C1: "#2f7bd9", C2: "#1f9d4b" };

export default function CompareTab({ ov, preset }: { ov: any; preset?: any }) {
  const [res, setRes] = useState<any>(null); const [state, setState] = useState("idle"); const [prog, setProg] = useState({ i: 0, n: 0 }); const [days, setDays] = useState(10); const [events, setEvents] = useState(true); const timer = useRef<any>(null);
  const poll = async () => { try { const s = await api("/api/tower/compare/status"); setProg({ i: s.i, n: s.n }); if (s.state === "done") { setRes(s.result); setState("done"); clearInterval(timer.current); } else if (s.state === "error") { setState("error"); clearInterval(timer.current); } else setState(s.state === "idle" ? "idle" : "running"); } catch {} };
  useEffect(() => { poll(); return () => clearInterval(timer.current); /* eslint-disable-next-line */ }, []);
  const start = async (d = days) => { setState("running"); setRes(null); await api("/api/tower/compare/start", { days: d, events }); clearInterval(timer.current); timer.current = setInterval(poll, 1500); };
  useEffect(() => { if (preset?.start) { if (preset.days) setDays(preset.days); start(preset.days || days); } /* eslint-disable-next-line */ }, [preset?.nonce]);
  const sig = (m: number[]) => m[1] > 0 || m[2] < 0;
  const t = res?.table; const maxCost = t ? Math.max(...Object.values(t).map((v: any) => v.route_cost[2])) * 1.05 : 1; const maxHit = t ? Math.max(...Object.values(t).map((v: any) => v.interceptions[2])) * 1.1 : 1;
  const verdict = (k: string, label: string, good: "up" | "down") => { const p = res.paired[k]; if (!p) return null; const m = p.on_time_rate; const d = k.split(" - "); return `${d[0]} vs ${d[1]}: on-time ${m[0] >= 0 ? "+" : ""}${(m[0] * 100).toFixed(1)} points (CI ${(m[1] * 100).toFixed(1)} to ${(m[2] * 100).toFixed(1)}), ${sig(m) ? "a real difference" : "not a clear difference at this sample size"}.`; };
  return (
    <div className="tgrid">
      <Panel title="Three configurations, same days" sub="C0 is the OEL planner alone. C1 adds CSP scheduling. C2 adds risk-aware costs. Every day has the same weather, parcels and disruptions for all three, so the differences are paired."
        right={<div className="row gap"><label className="inl">Days <select value={days} onChange={(e) => setDays(+e.target.value)}>{[10, 15, 20, 30].map((d) => <option key={d}>{d}</option>)}</select></label><label className="chk"><input type="checkbox" checked={events} onChange={(e) => setEvents(e.target.checked)} /> disruptions</label><button className="p" onClick={() => start()} disabled={state === "running"}>{state === "running" ? "Running…" : res ? "Run again" : "Run comparison"}</button></div>}>
        {state === "running" && <div><Busy text={`Simulating day ${Math.min(prog.n / 3, Math.floor(prog.i / 3) + 1)} of ${prog.n / 3 || days}…`} /><div className="progress"><i style={{ width: `${prog.n ? (prog.i / prog.n) * 100 : 5}%` }} /></div></div>}
        {state === "error" && <p className="note bad">The comparison failed. Check the backend log.</p>}
        {!res && state === "idle" && <p className="note">Press <b>Run comparison</b>. It takes about {Math.round(days * 2.4)} seconds. The result is kept until the instance changes.</p>}
        {res && <>
          <table className="mini cmpt"><thead><tr><th>Configuration</th><th colSpan={2}>On-time rate (95% CI)</th><th colSpan={2}>Total route cost</th><th colSpan={2}>Rival interceptions per day</th></tr></thead><tbody>
            {Object.entries(t).map(([c, v]: any) => <tr key={c}><td><b style={{ color: COLS[c] }}>{c}</b><small>{v.label}</small></td>
              <td><b>{pct(v.on_time_rate[0], 1)}</b><small>{pct(v.on_time_rate[1], 1)} to {pct(v.on_time_rate[2], 1)}</small></td><td className="w"><CIBar m={v.on_time_rate} color={COLS[c]} fmt={(x) => pct(x)} /></td>
              <td><b>{Math.round(v.route_cost[0])}</b><small>{Math.round(v.route_cost[1])} to {Math.round(v.route_cost[2])}</small></td><td className="w"><CIBar m={v.route_cost} max={maxCost} color={COLS[c]} fmt={(x) => String(Math.round(x))} /></td>
              <td><b>{v.interceptions[0].toFixed(1)}</b><small>{v.interceptions[1].toFixed(1)} to {v.interceptions[2].toFixed(1)}</small></td><td className="w"><CIBar m={v.interceptions} max={maxHit} color={COLS[c]} fmt={(x) => x.toFixed(1)} /></td></tr>)}</tbody></table>
          <div className="takeaway"><b>How to read this.</b> C1 beats C0 because the CSP respects time windows, vehicle abilities, capacity and the depot bays, which the plain planner ignores. C2 only changes the road costs. The planner now avoids risky zones, but a delay is a random event and slips and the rival add much more noise, so on this instance the effect of risk-aware costs is too small to separate from chance. A narrower confidence interval needs more days; a larger risk factor λ makes the planner avoid risk harder.</div>
          <p className="note">{res.days[0].length} simulated days · risk factor λ = {res.lambda} · computed in {res.seconds}s</p>
        </>}
      </Panel>
      {res && <div className="tgrid two">
        <Panel title="Paired differences" sub="Per-day difference between two configurations, with a 95% CI. If the interval contains 0 we cannot claim a difference.">
          <table className="mini"><thead><tr><th>Comparison</th><th>On-time (points)</th><th>Route cost</th><th>Interceptions</th></tr></thead><tbody>
            {Object.entries(res.paired).map(([k, v]: any) => <tr key={k}><td><b>{k}</b></td>
              <td className={sig(v.on_time_rate) ? (v.on_time_rate[0] > 0 ? "ok" : "no") : ""}>{(v.on_time_rate[0] * 100).toFixed(1)} <small>[{(v.on_time_rate[1] * 100).toFixed(1)}, {(v.on_time_rate[2] * 100).toFixed(1)}]</small></td>
              <td className={sig(v.route_cost) ? (v.route_cost[0] < 0 ? "ok" : "no") : ""}>{v.route_cost[0].toFixed(0)} <small>[{v.route_cost[1].toFixed(0)}, {v.route_cost[2].toFixed(0)}]</small></td>
              <td className={sig(v.interceptions) ? "ok" : ""}>{v.interceptions[0].toFixed(1)} <small>[{v.interceptions[1].toFixed(1)}, {v.interceptions[2].toFixed(1)}]</small></td></tr>)}</tbody></table>
          <ul className="finds">{["C1 - C0", "C2 - C1"].map((k) => <li key={k}>{verdict(k, "", "up")}</li>)}</ul>
        </Panel>
        <Panel title="Day by day" sub="On-time rate; disruptions that fired are listed on the right"><div className="cptscroll"><table className="mini"><thead><tr><th>Day</th><th>C0</th><th>C1</th><th>C2</th><th>Disruptions</th></tr></thead><tbody>
          {res.days[0].map((d: any, i: number) => <tr key={i}><td>{d.seed}</td>{[0, 1, 2].map((k) => <td key={k}>{pct(res.days[k][i].on_time_rate)}</td>)}<td><small>{d.events.map((e: string) => e.replace("_", " ")).join(", ") || "none"}</small></td></tr>)}</tbody></table></div></Panel>
      </div>}
    </div>
  );
}
