"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { CLS_COL, CLS_LABEL } from "../../lib/tower";
import { Panel, Stat, Busy } from "./common";

function Grid({ rows, vehicles, slots, rush, bays }: { rows: any[]; vehicles: any[]; slots: number; rush: number[]; bays: number }) {
  const cell = (v: number, s: number) => rows.filter((r) => r.vehicle_index === v && r.slot === s);
  return <div className="sgrid-wrap"><table className="sgrid"><thead><tr><th />{Array.from({ length: slots }).map((_, s) => <th key={s} className={rush.includes(s) ? "rush" : ""}>{s}</th>)}</tr></thead><tbody>
    {vehicles.map((veh, v) => <tr key={v}><th><b>{veh.id}</b><small>cap {veh.capacity}</small></th>{Array.from({ length: slots }).map((_, s) => { const c = cell(v, s); const load = c.reduce((a, b) => a + b.weight, 0);
      return <td key={s} className={`${rush.includes(s) ? "rush" : ""} ${c.length ? "has" : ""}`}>{c.map((p) => <span key={p.parcel} className="chipp" style={{ borderColor: CLS_COL[p.cls] }} title={`parcel ${p.parcel}: weight ${p.weight}, ${CLS_LABEL[p.cls]}, window ${p.window[0]}-${p.window[1]}`}>{p.parcel}<i style={{ background: CLS_COL[p.cls] }} /></span>)}{c.length > 0 && <em className={load > veh.capacity ? "over" : ""}>{load}/{veh.capacity}</em>}</td>; })}</tr>)}
    <tr className="bays"><th>depot</th>{Array.from({ length: slots }).map((_, s) => { const used = new Set(rows.filter((r) => r.slot === s).map((r) => r.vehicle_index)).size; return <td key={s} className={used > bays ? "over" : ""}>{used}/{bays}</td>; })}</tr></tbody></table></div>;
}

export default function ScheduleTab({ inst, ov, preset }: { inst: any; ov: any; preset?: any }) {
  const [cmp, setCmp] = useState<any>(null); const [sol, setSol] = useState<any>(null); const [busy, setBusy] = useState(false); const [which, setWhich] = useState({ instance: "daily", method: "backtracking" });
  const S = ov.settings;
  useEffect(() => { api("/api/tower/csp/compare").then(setCmp).catch(() => {}); solve(preset?.instance || "daily", preset?.method || "backtracking"); /* eslint-disable-next-line */ }, [preset?.nonce]);
  const solve = async (instance: string, method: string) => { setBusy(true); setWhich({ instance, method }); try { setSol(await api("/api/tower/csp/solve", { instance, method, seed: 0 })); } catch { setSol(null); } setBusy(false); };
  return (
    <div className="tgrid two">
      <div className="tcol">
        <Panel title="The model" sub="One variable per parcel: (vehicle, time slot)">
          <ol className="rules">{ov.constraints.map((c: any) => <li key={c.id}><b>{c.id}</b><span>{c.rule}</span><small>{c.kind}</small></li>)}</ol>
          <div className="stats"><Stat label="Fleet" value={S.fleet_size} sub="vehicles" /><Stat label="Slots" value={S.time_slots} sub={`${ov.slot_length} cost units each`} /><Stat label="Depot bays" value={S.charging_bays} sub="per slot" /></div>
          <table className="mini"><thead><tr><th>Vehicle</th><th>Capacity</th><th>Can carry</th></tr></thead><tbody>{S.vehicles.map((v: any) => <tr key={v.id}><td>{v.id}</td><td>{v.capacity}</td><td>{v.classes.length ? v.classes.map((c: string) => CLS_LABEL[c]).join(", ") : "standard parcels only"}</td></tr>)}</tbody></table>
        </Panel>
        <Panel title="Solve it" sub="Both solvers are written from scratch, no CSP library">
          <div className="seg" role="group">{[["daily", "backtracking"], ["daily", "min-conflicts"], ["stress", "backtracking"], ["stress", "min-conflicts"]].map(([a, b]) => <button key={a + b} className={which.instance === a && which.method === b ? "on" : ""} disabled={busy} onClick={() => solve(a, b)}><b>{a === "daily" ? `Daily (${S.parcels_per_day})` : `Stress (${S.stress_parcels})`}</b><small>{b === "backtracking" ? "MRV + forward checking" : "min-conflicts"}</small></button>)}</div>
          {busy && <Busy text="Solving…" />}
          {sol && !busy && <div className="stats"><Stat label="Result" value={sol.success ? "Solved" : "No schedule"} tone={sol.success ? "good" : "bad"} /><Stat label="Assignments tried" value={sol.assignments_tried.toLocaleString()} /><Stat label="Run time" value={`${(sol.seconds * 1000).toFixed(1)} ms`} /><Stat label="Rule violations" value={sol.success ? sol.problems.length : "n/a"} tone={sol.success && !sol.problems.length ? "good" : "bad"} /></div>}
        </Panel>
      </div>
      <div className="tcol wide">
        {sol && sol.rows.length > 0 && <Panel title="Schedule" sub={`${sol.instance === "daily" ? "Daily" : "Stress"} instance · each chip is a parcel, its colour is the parcel class · ${sol.method}`}>
          <Grid rows={sol.rows} vehicles={sol.vehicles} slots={sol.slots} rush={ov.rush_slots || []} bays={S.charging_bays} />
          <div className="legend">{Object.keys(CLS_COL).map((k) => <span key={k}><i style={{ background: CLS_COL[k] }} />{CLS_LABEL[k]}</span>)}<span>load / capacity under each cell, vehicles at the depot / bays in the last row</span></div>
        </Panel>}
        {cmp && <Panel title="Backtracking vs min-conflicts" sub="Assignments tried and run time on every instance">
          <table className="mini cmp"><thead><tr><th>Instance</th><th>Parcels</th><th>Method</th><th>Solved</th><th>Assignments</th><th>Time</th><th /></tr></thead><tbody>
            {cmp.rows.map((r: any, k: number) => <tr key={k}><td>{r.instance}</td><td>{r.parcels}</td><td>{r.method}</td><td className={r.success ? "ok" : "no"}>{r.success ? "yes" : "no"}</td><td>{r.assignments_tried.toLocaleString()}</td><td>{r.seconds < 1 ? `${(r.seconds * 1000).toFixed(1)} ms` : `${r.seconds.toFixed(1)} s`}</td><td><small>{r.note}</small></td></tr>)}</tbody></table>
          <div className="takeaway"><b>When each works better.</b> Backtracking with forward checking is complete: it finds a schedule if one exists and, when none exists, proves it quickly (see the over-constrained row). Min-conflicts repairs a full random assignment, so it needs far fewer steps on big loose instances, but it can never prove that no schedule exists: it only gives up at its step limit.</div>
        </Panel>}
        {!cmp && <Busy text="Comparing the solvers…" />}
      </div>
    </div>
  );
}
