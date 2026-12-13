"use client";
import { useEffect } from "react";
import Icon from "../ui/Icon";
import { STEPS, CODE_MAP, QA, CHECKLIST } from "../../lib/demo";

const TABCOL: Record<string, string> = { demo: "#8b5cf6", rival: "#f43f5e", schedule: "#3b82f6", risk: "#10b981", tower: "#f59e0b", compare: "#f97316", dispatcher: "#d946ef" };
const NODES = [
  { t: "Parcels", s: "windows, classes, weights", k: "", tab: "tower", ic: "truck" },
  { t: "CSP schedule", s: "vehicle + slot for each parcel", k: "t2", tab: "schedule", ic: "grid" },
  { t: "Risk-aware planner", s: "OEL costs x (1 + λ·P(delay))", k: "t3", tab: "risk", ic: "cloud" },
  { t: "Vehicles drive", s: "slips + rival (Alpha-Beta)", k: "t1", tab: "rival", ic: "target" },
  { t: "Disruption?", s: "schedule again", k: "t4", tab: "tower", ic: "chart" },
];

export default function DemoTab({ ov, onStart, onStep, go, preset, present, setPresent }: any) {
  useEffect(() => { if (preset?.scroll) setTimeout(() => document.getElementById(preset.scroll)?.scrollIntoView({ behavior: "smooth", block: "start" }), 250); }, [preset?.nonce]);
  const S = ov.settings; const live = STEPS.map((s, i) => ({ ...s, i })).filter((s) => s.part === "live"); const tech = STEPS.map((s, i) => ({ ...s, i })).filter((s) => s.part === "tech");
  const Card = ({ s }: any) => <button className="dstep" style={{ ["--c" as any]: TABCOL[s.tab] }} onClick={() => onStep(s.i)}><span className="dn">{s.i + 1}</span><span className="db"><b>{s.title}</b><em>“{s.say}”</em><small><Icon name="play" size={12} /> {s.click}</small></span><span className="dm">{s.mins}</span></button>;
  return (
    <div className="demo">
      <section className="hero2">
        <div className="hcopy"><span className="eyebrow">CS-370 · Semester project</span><h2>Smart City Delivery Control Tower</h2>
          <p>A delivery company that schedules a fleet, routes it with risk-aware costs, outplays a rival and answers plain-language requests. Everything on these screens is computed live by the code you can open.</p>
          <div className="hbtns"><button className="go" onClick={onStart}><Icon name="play" size={16} /> Start the live demo</button><button className="ghost" onClick={() => setPresent(!present)} aria-pressed={present}><Icon name="screen" size={16} /> {present ? "Presentation mode on" : "Presentation mode"}</button></div>
          <p className="keys">In the demo: <kbd>→</kbd> next step, <kbd>←</kbd> previous, <kbd>Esc</kbd> leave</p></div>
        <div className="road" aria-hidden="true"><i className="dash" /><span className="rtruck"><Icon name="truck" size={34} /></span><span className="rtruck two"><Icon name="truck" size={26} /></span></div>
      </section>

      <section className="tp pipeline"><header className="tph"><div><h3>How the system fits together</h3><p>Click a block to jump to its screen. The LLM dispatcher can call any of these through four tools.</p></div></header>
        <div className="flow">{NODES.map((n, i) => <button key={n.t} className={`fnode ${n.k}`} onClick={() => go(n.tab)}><span className="fi"><Icon name={n.ic} size={18} /></span><b>{n.t}</b><small>{n.s}</small>{n.k && <span className="tk">Task {n.k.slice(1)}</span>}</button>).reduce((a: any[], x, i) => (i ? [...a, <span key={`a${i}`} className="farrow" aria-hidden="true"><Icon name="right" size={18} /></span>, x] : [x]), [])}</div>
        <div className="flowback"><span>reschedule when a disruption fires</span></div>
        <div className="flow llm"><button className="fnode t4" onClick={() => go("dispatcher")}><span className="fi"><Icon name="brain" size={18} /></span><b>LLM dispatcher</b><small>plan_route · simulate · reschedule · query_risk, every call validated first</small><span className="tk">Task 4</span></button></div>
      </section>

      <div className="tgrid two tight">
        <section className="tp"><header className="tph"><div><h3>Live demo <span className="tag">5 to 7 min</span></h3><p>Normal day, a day with a disruption, one dispatcher request, the numbers.</p></div></header><div className="dsteps">{live.map((s) => <Card key={s.i} s={s} />)}</div></section>
        <section className="tp"><header className="tph"><div><h3>Technical walkthrough <span className="tag">3 to 5 min</span></h3><p>The model behind each task and what to say about it.</p></div></header><div className="dsteps">{tech.map((s) => <Card key={s.i} s={s} />)}</div></section>
      </div>

      <section className="tp"><header className="tph"><div><h3>Final project checklist</h3><p>Everything the brief asks for, where to see it, and whether it is done. Click a heading to open that screen.</p></div></header>
        <div className="chk5">{CHECKLIST.map((g: any) => <div key={g.task} className="chkcard" style={{ ["--c" as any]: g.color }}><button className="chkh" onClick={() => go(g.tab)}>{g.task}<Icon name="right" size={15} /></button>
          <ul>{g.items.map((x: string) => <li key={x} className="done">{x}</li>)}{(g.later || []).map((x: string) => <li key={x} className="later">{x}</li>)}</ul></div>)}</div></section>

      <section className="tp"><header className="tph"><div><h3>The project instance</h3><p>Derived from the CMS IDs; the same IDs always give the same instance. The instructor can change one value and we rerun.</p></div></header>
        <div className="isigns">{[["Fleet", `${S.fleet_size} vehicles`], ["Time slots", `${S.time_slots} × ${ov.slot_length}`], ["Depot bays", S.charging_bays], ["Parcels / day", S.parcels_per_day], ["Stress test", `${S.stress_parcels} parcels`], ["Risk causes", S.risk_causes.join(", ").replace(/_/g, " ")], ["Risk factor λ", S.risk_factor], ["Rival", `${S.rival_type}, depth ${S.rival_depth}`], ["Slip", S.slip_probability], ["Events", S.disruption_events.join(", ").replace(/_/g, " ")]].map(([k, v]: any) => <div key={k} className="isign"><small>{k}</small><b>{v}</b></div>)}</div></section>

      <section className="tp" id="codemap"><header className="tph"><div><h3>Where is the code</h3><p>Every member should be able to explain any of these files.</p></div><span className="tag good">python run_tower.py reproduces everything</span></header>
        <table className="mini codemap"><thead><tr><th>Part</th><th>File</th><th>What is in it</th></tr></thead><tbody>{CODE_MAP.map((r) => <tr key={r.file}><td><span className="tag">{r.task}</span></td><td><code>{r.file}</code></td><td>{r.what}</td></tr>)}</tbody></table></section>

      <section className="tp"><header className="tph"><div><h3>Questions you may get</h3></div></header><div className="qa">{QA.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    </div>
  );
}
