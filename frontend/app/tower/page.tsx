"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../lib/api";
import { applyAppearance, DEFAULT_APPEARANCE } from "../../lib/themes";
import { loadLlm, saveLlm, llmLabel } from "../../lib/llmStore";
import { STEPS, EXPLAIN } from "../../lib/demo";
import LLMSettings, { LLMCfg, MOCK } from "../../components/dialogs/LLMSettings";
import ErrorBoundary from "../../components/ui/ErrorBoundary";
import Icon from "../../components/ui/Icon";
import AppSwitch from "../../components/ui/AppSwitch";
import Logo from "../../components/ui/Logo";
import { Busy } from "../../components/tower/common";
import DemoTab from "../../components/tower/DemoTab";
import TowerTab from "../../components/tower/TowerTab";
import RivalTab from "../../components/tower/RivalTab";
import ScheduleTab from "../../components/tower/ScheduleTab";
import RiskTab from "../../components/tower/RiskTab";
import CompareTab from "../../components/tower/CompareTab";
import DispatcherTab from "../../components/tower/DispatcherTab";

const TABS = [
  { id: "demo", label: "Start here", sub: "Overview + live demo", icon: "screen", task: "", color: "#8b5cf6", hint: "The whole project on one page, and a guided demo", group: 0 },
  { id: "rival", label: "Rival agent", sub: "Task 1 · Alpha-Beta", icon: "target", task: "T1", color: "#f43f5e", hint: "Minimax, Alpha-Beta and 40 games", group: 1 },
  { id: "schedule", label: "Fleet schedule", sub: "Task 2 · CSP", icon: "grid", task: "T2", color: "#3b82f6", hint: "Backtracking with MRV against min-conflicts", group: 1 },
  { id: "risk", label: "Delivery risk", sub: "Task 3 · Bayesian", icon: "cloud", task: "T3", color: "#10b981", hint: "Probabilities, exact inference and risk-aware routes", group: 1 },
  { id: "tower", label: "Control tower", sub: "Task 4 · Simulation", icon: "truck", task: "T4", color: "#f59e0b", hint: "A whole day: schedule, routes, rival, disruptions", group: 1 },
  { id: "compare", label: "C0 · C1 · C2", sub: "Task 4 · Compare", icon: "chart", task: "T4", color: "#f97316", hint: "Three configurations with confidence intervals", group: 1 },
  { id: "dispatcher", label: "Dispatcher", sub: "Task 4 · LLM tools", icon: "brain", task: "T4", color: "#d946ef", hint: "Plain-language requests, validated before they run", group: 1 },
];

export default function TowerPage() {
  const router = useRouter(); const [tab, setTab] = useState("demo"); const [preset, setPreset] = useState<any>(null); const [ov, setOv] = useState<any>(null); const [inst, setInst] = useState<any>(null); const [err, setErr] = useState("");
  const [llm, setLlm] = useState<LLMCfg>(MOCK); const [llmOpen, setLlmOpen] = useState(false); const [step, setStep] = useState<number | null>(null); const [present, setPresent] = useState(false); const [notes, setNotes] = useState(true); const [autoStart, setAutoStart] = useState(false);
  useEffect(() => {
    try { const t = JSON.parse(localStorage.getItem("oel-appearance2") || "null"); applyAppearance({ ...DEFAULT_APPEARANCE, ...(t || {}) }); } catch {}
    setLlm(loadLlm()); try { const h = window.location.hash.replace("#", ""); if (TABS.some((t) => t.id === h)) setTab(h); if (h === "start") setAutoStart(true); } catch {}
    api("/api/instance").then(setInst).catch(() => setErr("The backend is not reachable."));
    api("/api/tower/overview").then(setOv).catch(() => setErr("The backend is not reachable."));
  }, []);
  const go = useCallback((id: string, p?: any) => { setTab(id); setPreset(p ? { ...p, nonce: Date.now() } : null); try { window.history.replaceState(null, "", `#${id}`); window.scrollTo({ top: 0 }); } catch {} }, []);
  const apply = useCallback((i: number) => { const s = STEPS[i]; setStep(i); go(s.tab, s.preset || {}); }, [go]);
  const exit = () => setStep(null);
  useEffect(() => { if (autoStart && ov && inst) { setAutoStart(false); apply(0); } }, [autoStart, ov, inst, apply]);
  useEffect(() => {
    if (step === null) return;
    const k = (e: KeyboardEvent) => { const t = (e.target as HTMLElement)?.tagName; if (t === "INPUT" || t === "TEXTAREA" || t === "SELECT") return;
      if (e.key === "ArrowRight") { e.preventDefault(); apply(Math.min(STEPS.length - 1, step + 1)); } else if (e.key === "ArrowLeft") { e.preventDefault(); apply(Math.max(0, step - 1)); } else if (e.key === "Escape") exit(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [step, apply]);

  const members: string[] = String(ov?.stamp || inst?.stamp || "").split("|").map((s) => s.trim()).filter(Boolean);
  const cur = TABS.find((t) => t.id === tab)!; const S = ov?.settings; const st = step !== null ? STEPS[step] : null;
  return (
    <div className={`tw ${present ? "present" : ""}`} style={{ ["--tk" as any]: cur.color }}>
      <div className="hwrap">
        <AppSwitch />
        <header className="hbar">
          <div className="bbrand"><span className="blogo" aria-hidden="true"><Logo size={46} /></span><div><b>CityPilot Control Tower</b><small>Smart City Delivery · CS-370</small></div></div>
          <div className="members" title="Group members">{members.map((m, i) => { const nm = m.replace(/\s*\(.*$/, ""), id = (m.match(/\((.*?)\)/) || [])[1]; return <span key={m} className="mem" title={m}><i style={{ background: ["#3b82f6", "#10b981", "#f59e0b", "#f43f5e"][i % 4] }}>{nm.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</i><span><b>{nm}</b><small>{id}</small></span></span>; })}</div>
          <div className="hact">
            <button className="gbtn" onClick={() => setLlmOpen(true)} title="Choose the LLM used by the dispatcher"><Icon name="chip" size={16} /><span>{llm.provider === "mock" ? "Simulated LLM" : llmLabel(llm)}</span></button>
            <button className={`gbtn ${present ? "on" : ""}`} aria-pressed={present} onClick={() => setPresent(!present)} title="Bigger text for the projector"><Icon name="screen" size={16} /><span>Present</span></button>
            {step === null ? <button className="demogo" onClick={() => apply(0)}><Icon name="play" size={16} />Start demo</button> : <button className="demogo off" onClick={exit}><Icon name="close" size={16} />Leave demo</button>}
          </div>
        </header>
        <nav className="tnav" aria-label="control tower sections">
          {TABS.map((t) => <button key={t.id} className={`tab ${tab === t.id ? "on" : ""}`} style={{ ["--tc" as any]: t.color }} aria-current={tab === t.id ? "page" : undefined} onClick={() => go(t.id)}>
            <span className="ti"><Icon name={t.icon} size={19} /></span><span className="tt"><b>{t.label}</b><small>{t.sub}</small></span></button>)}
        </nav>
      </div>
      <div className="pgban"><span className="pgi"><Icon name={cur.icon} size={30} /></span><div><h1>{cur.label}</h1><p>{cur.hint}</p></div>{cur.task && <span className="pgt">{cur.task === "T4" ? "Task 4" : `Task ${cur.task.slice(1)}`}</span>}</div>
      {S && <div className="ctx" aria-label="project instance">
        {[["Fleet", `${S.fleet_size} vehicles`], ["Slots", `${S.time_slots} × ${ov.slot_length}`], ["Depot bays", S.charging_bays], ["Parcels / day", S.parcels_per_day], ["Risk factor λ", S.risk_factor], ["Rival", `${S.rival_type}, depth ${S.rival_depth}`], ["Slip", S.slip_probability]].map(([k, v]: any) => <span key={k} className="cp"><small>{k}</small><b>{v}</b></span>)}
        <span className="cp ev"><small>Disruptions</small><b>{S.disruption_events.map((e: string) => e.replace(/_/g, " ")).join(" · ")}</b></span></div>}
      {llmOpen && <LLMSettings cfg={llm} required={false} onSave={(c: LLMCfg) => { setLlm(c); saveLlm(c); }} onClose={() => setLlmOpen(false)} />}
      {err && <div className="banner">{err} Start it with <code>python -m uvicorn api.server:app --port 8000</code> inside the backend folder.</div>}
      <main className={`tower ${st ? "withbar" : ""}`}>
        {ov && tab !== "demo" && EXPLAIN[tab] && <details className="explain"><summary><Icon name="book" size={15} /> How to explain this screen</summary><ul>{EXPLAIN[tab].map((x) => <li key={x}>{x}</li>)}</ul></details>}
        <ErrorBoundary>
          {!ov || !inst ? (!err && <Busy text="Starting the control tower (the risk network is learned from 4,000 simulated deliveries)…" />) : <div key={tab} className="tabpane">
            {tab === "demo" && <DemoTab ov={ov} onStart={() => apply(0)} onStep={apply} go={go} preset={preset} present={present} setPresent={setPresent} />}
            {tab === "tower" && <TowerTab inst={inst} ov={ov} preset={preset} />}
            {tab === "rival" && <RivalTab inst={inst} preset={preset} />}
            {tab === "schedule" && <ScheduleTab inst={inst} ov={ov} preset={preset} />}
            {tab === "risk" && <RiskTab inst={inst} ov={ov} preset={preset} />}
            {tab === "compare" && <CompareTab ov={ov} preset={preset} />}
            {tab === "dispatcher" && <DispatcherTab llm={llm} onSettings={() => setLlmOpen(true)} ov={ov} preset={preset} />}
          </div>}
        </ErrorBoundary>
      </main>
      <footer className="tfoot">{ov?.stamp || inst?.stamp}</footer>
      {st && step !== null && <aside className="pbar" role="region" aria-label="demo presenter">
        <div className="ptop"><span className="pstep">{step + 1}<small>/{STEPS.length}</small></span><div className="ptitle"><b>{st.title}</b><small>{st.part === "live" ? "Live demo" : "Technical walkthrough"} · about {st.mins}</small></div>
          <div className="pdots" aria-hidden="true">{STEPS.map((_, i) => <i key={i} className={i === step ? "on" : i < step ? "done" : ""} />)}</div>
          <div className="pbtns"><button onClick={() => apply(Math.max(0, step - 1))} disabled={step === 0} aria-label="previous step"><Icon name="left" size={16} /></button><button onClick={() => apply(step)} title="Do this step again">Redo</button><button className="next" onClick={() => (step === STEPS.length - 1 ? exit() : apply(step + 1))}>{step === STEPS.length - 1 ? "Finish" : "Next"}<Icon name="right" size={16} /></button>
            <button onClick={() => setNotes(!notes)} aria-pressed={notes} title="Show or hide the speaker notes">Notes</button></div></div>
        {notes && <div className="pnotes"><p className="psay">“{st.say}”</p><ul>{st.notes.map((n) => <li key={n}>{n}</li>)}</ul></div>}
      </aside>}
    </div>
  );
}
