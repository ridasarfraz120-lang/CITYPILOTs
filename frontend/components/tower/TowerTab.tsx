"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../lib/api";
import { VCOL, CLS_COL, CLS_LABEL, pct } from "../../lib/tower";
import { CityCanvas, Panel, Stat, Busy, Gantt, Layers } from "./common";

const CFG: Record<string, string> = { C0: "OEL planner only", C1: "+ CSP scheduling", C2: "+ risk-aware costs" };
const EVENT_LABEL: Record<string, string> = { road_closure: "Road closure", vehicle_breakdown: "Vehicle breakdown", surge_orders: "Surge of orders", storm: "Storm", depot_outage: "Depot outage" };

function at(cells: number[][], T: number) {              // last recorded cell at or before time T
  let lo = 0, hi = cells.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (cells[mid][2] <= T) lo = mid; else hi = mid - 1; } return lo;
}

export default function TowerTab({ inst, ov, preset }: { inst: any; ov: any; preset?: any }) {
  const [cfg, setCfg] = useState("C2"); const [seed, setSeed] = useState(100); const [events, setEvents] = useState(true);
  const [day, setDay] = useState<any>(null); const [busy, setBusy] = useState(false); const [T, setT] = useState(0); const [playing, setPlaying] = useState(false); const [speed, setSpeed] = useState(1);
  const [others, setOthers] = useState<Record<string, any>>({}); const raf = useRef(0); const last = useRef(0);
  const S = ov.settings.time_slots; const vehicles = ov.settings.vehicles;

  const run = async (c = cfg, sd = seed, ev = events) => {
    setBusy(true); setPlaying(false); setT(0);
    try { const d = await api("/api/tower/day", { config: c, seed: sd, events: ev }); setDay(d); setOthers((o) => ({ ...o, [c]: d })); setPlaying(true); } catch { setDay(null); }
    setBusy(false);
  };
  const runAll = async (sd = seed, ev = events) => {
    setBusy(true); setPlaying(false);
    try { const ds = await Promise.all(["C0", "C1", "C2"].map((c) => api("/api/tower/day", { config: c, seed: sd, events: ev }))); const o: any = {}; ds.forEach((d: any) => (o[d.config] = d)); setOthers(o); setDay(o[cfg]); setT(0); setPlaying(true); } catch {}
    setBusy(false);
  };
  useEffect(() => {
    if (!preset) { run(); return; }
    const c = preset.config || "C2", sd = preset.seed ?? 100, ev = preset.events ?? true; setCfg(c); setSeed(sd); setEvents(ev);
    if (preset.compareAll) runAll(sd, ev); else run(c, sd, ev);
    /* eslint-disable-next-line */ }, [preset?.nonce]);

  const maxT = useMemo(() => (day ? Math.max(day.L * S, ...day.trace.map((r: any) => r.end)) : 1), [day, S]);
  useEffect(() => {
    if (!playing || !day) return; const step = (now: number) => { const dt = Math.min(60, now - (last.current || now)); last.current = now; setT((t) => { const n = t + dt * 0.35 * speed * (maxT / 600); if (n >= maxT) { setPlaying(false); return maxT; } return n; }); raf.current = requestAnimationFrame(step); };
    last.current = 0; raf.current = requestAnimationFrame(step); return () => cancelAnimationFrame(raf.current);
  }, [playing, day, speed, maxT]);

  const layers: Layers = useMemo(() => {
    if (!day) return { depot: ov.depot };
    const routes: any[] = [], dots: any[] = [];
    day.trace.forEach((r: any) => {
      if (T < r.start) return; const i = at(r.cells, T); const col = VCOL[r.vehicle_index % VCOL.length];
      routes.push({ path: r.cells.slice(Math.max(0, i - 160), i + 1).map((c: number[]) => [c[0], c[1]]), color: col, width: 0.3, alpha: T > r.end ? 0.28 : 0.9 });
      if (T <= r.end) { dots.push({ cell: [r.cells[i][0], r.cells[i][1]], color: col, label: r.vehicle.replace("V", ""), ring: false }); const rv = r.rival[Math.min(i, r.rival.length - 1)]; if (rv) dots.push({ cell: rv, color: "#c0392b", label: "R", square: true }); }
    });
    const pins = day.parcel_list.map((p: any) => { const res = day.results[String(p.id)]; const done = res && res.t != null && res.t <= T;
      return { cell: p.cell, label: String(p.id), color: CLS_COL[p.cls] || "#888", state: done ? (res.status === "on_time" ? "ok" : "late") : T >= maxT && res && (res.status === "rejected" || res.status === "unserved") ? "bad" : "wait" }; });
    const closed = day.events.filter((e: any) => e.event === "road_closure" && T >= e.slot * day.L).flatMap((e: any) => e.cells || []);
    return { routes, dots, pins, closed, depot: ov.depot };
  }, [day, T, ov.depot, maxT]);

  const L = day?.L || ov.slot_length; const slot = Math.min(S - 1, Math.floor(T / L)); const deliveries = day ? Object.entries(day.results).filter(([, r]: any) => r.t != null).map(([id, r]: any) => ({ t: r.t, v: vehicles.findIndex((v: any) => v.id === r.vehicle), status: r.status })) : [];
  const live = day ? Object.values(day.results).filter((r: any) => r.t != null && r.t <= T).length : 0;

  return (
    <div className="tgrid two">
      <div className="tcol">
        <Panel title="Today's plan" sub="One simulated day, the same city and the same weather for every configuration">
          <div className="seg" role="group" aria-label="configuration">
            {Object.keys(CFG).map((c) => <button key={c} className={cfg === c ? "on" : ""} aria-pressed={cfg === c} onClick={() => { setCfg(c); if (others[c]) { setDay(others[c]); setT(0); setPlaying(true); } else run(c); }}><b>{c}</b><small>{CFG[c]}</small></button>)}
          </div>
          <div className="row gap"><label className="inl">Day <input type="number" value={seed} onChange={(e) => setSeed(+e.target.value || 0)} /></label>
            <label className="chk"><input type="checkbox" checked={events} onChange={(e) => setEvents(e.target.checked)} /> disruptions</label></div>
          <div className="row gap"><button className="p" onClick={() => run()} disabled={busy}>{busy ? "Simulating…" : "Run this day"}</button><button onClick={() => runAll()} disabled={busy} title="Run C0, C1 and C2 on this same day">Compare all three</button>
            <button onClick={() => { const s = seed + 1; setSeed(s); run(cfg, s); }} disabled={busy}>Next day</button></div>
        </Panel>
        {day && <Panel title="Result of the day" sub={`${day.weather} weather · ${day.parcels} parcels · ${day.seconds}s to simulate`}>
          <div className="stats">
            <Stat label="On time" value={pct(day.on_time_rate)} sub={`${day.on_time} of ${day.parcels}`} tone={day.on_time_rate >= 0.8 ? "good" : day.on_time_rate < 0.5 ? "bad" : "warn"} />
            <Stat label="Route cost" value={Math.round(day.route_cost)} sub="driving time units" />
            <Stat label="Rival hits" value={day.interceptions} sub={`${day.alphabeta_nodes} Alpha-Beta nodes`} />
            <Stat label="Slips" value={day.slips} sub={`${day.replans} replans`} />
          </div>
          {Object.keys(others).length > 1 && <table className="mini"><thead><tr><th>Config</th><th>On time</th><th>Cost</th><th>Hits</th></tr></thead><tbody>{["C0", "C1", "C2"].filter((c) => others[c]).map((c) => <tr key={c} className={c === cfg ? "sel" : ""}><td>{c}</td><td>{pct(others[c].on_time_rate)}</td><td>{Math.round(others[c].route_cost)}</td><td>{others[c].interceptions}</td></tr>)}</tbody></table>}
          <p className="note">Late {day.late} · rejected {day.rejected} · not served {day.unserved}</p>
        </Panel>}
        {day && day.events.length > 0 && <Panel title="Disruptions" sub="The CSP schedules the rest of the day again each time">
          <ul className="evlist">{day.events.map((e: any, i: number) => <li key={i}><b>{EVENT_LABEL[e.event] || e.event}</b><span className="tag">slot {e.slot}</span><p>{e.detail}</p>
            {e.resched && <small>{e.resched.success === false && <span className="tag warn">best effort</span>}{e.resched.method}{e.resched.assignments_tried ? ` · ${e.resched.assignments_tried} assignments` : ""}{e.resched.moved != null ? ` · ${e.resched.moved} parcels moved` : ""}{e.resched.stranded?.length ? ` · ${e.resched.stranded.length} cannot be carried` : ""}</small>}</li>)}</ul></Panel>}
      </div>
      <div className="tcol wide">
        <Panel title="City" sub={day ? `Slot ${slot}${day.rush_slots.includes(slot) ? " · rush hour" : ""} · ${live} of ${day.parcels} parcels delivered` : "…"} right={<div className="legend">{Object.keys(CLS_COL).map((k) => <span key={k}><i style={{ background: CLS_COL[k] }} />{CLS_LABEL[k]}</span>)}</div>}>
          {busy && !day ? <Busy text="Simulating the day…" /> : <CityCanvas inst={inst} layers={layers} stamp={ov.stamp} />}
          {day && <div className="player">
            <button onClick={() => { if (T >= maxT) setT(0); setPlaying(!playing); }} aria-label={playing ? "pause" : "play"}>{playing ? "Pause" : T >= maxT ? "Replay" : "Play"}</button>
            <input type="range" min={0} max={Math.round(maxT)} value={Math.round(T)} onChange={(e) => { setPlaying(false); setT(+e.target.value); }} aria-label="time" />
            <select value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="speed"><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option></select>
          </div>}
        </Panel>
        {day && <Panel title="Vehicle timeline" sub="Bars are runs from the depot, dots are deliveries (green on time, amber late)">
          <Gantt runs={day.trace} events={day.events} slots={S} L={L} rush={day.rush_slots} deliveries={deliveries} />
          <div className="legend">{vehicles.map((v: any, i: number) => <span key={v.id}><i style={{ background: VCOL[i % VCOL.length] }} />{v.id} (cap {v.capacity}{v.classes.length ? `, ${v.classes.map((c: string) => CLS_LABEL[c]).join(" + ")}` : ""})</span>)}</div>
        </Panel>}
      </div>
    </div>
  );
}
