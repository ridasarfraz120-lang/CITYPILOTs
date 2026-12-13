"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../../lib/api";
import AppSwitch from "../../components/ui/AppSwitch";
import Icon from "../../components/ui/Icon";
import Logo from "../../components/ui/Logo";
import { useNet } from "../../lib/net";

const AV = ["#3b82f6", "#10b981", "#f59e0b", "#f43f5e"];

export default function StartPage() {
  const router = useRouter(); const [stamp, setStamp] = useState(""); const [ok, setOk] = useState<boolean | null>(null); const net = useNet();
  useEffect(() => { api("/api/instance").then((d) => { setStamp(d.stamp || ""); setOk(true); }).catch(() => setOk(false)); }, []);
  const members = stamp.split("|").map((s) => s.trim()).filter(Boolean);
  const Card = ({ c, tag, icon, title, line, points, demo, go, label, extra }: any) => (
    <article className="pcard" style={{ ["--c" as any]: c }}>
      <header><span className="pico"><Icon name={icon} size={26} /></span><span className="ptag">{tag}</span><h2>{title}</h2><p>{line}</p></header>
      <div className="pbody"><h4>What you can do here</h4><ul>{points.map((x: string) => <li key={x}>{x}</li>)}</ul><div className="pdemo"><b>In the viva: </b>{demo}</div></div>
      <footer><button className="pbtn" onClick={() => router.push(go)}>{label}<Icon name="right" size={16} /></button>{extra}</footer>
    </article>
  );
  return (
    <div className="home">
      <AppSwitch />
      <section className="hhero">
        <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 10 }}><Logo size={34} />CityPilot · CS-370 Artificial Intelligence</span>
        <h1>CityPilot: Autonomous Delivery Agent and Smart City Control Tower</h1>
        <p>Three parts, one city. The first two are the Open Ended Lab (OEL): an LLM that takes commands, and a dashboard where the planners run. The third is the semester project, built on top of the OEL planner.</p>
        <div className="hrow"><div className="hmem">{members.map((m, i) => { const nm = m.replace(/\s*\(.*$/, ""), id = (m.match(/\((.*?)\)/) || [])[1]; return <span key={m}><i style={{ background: AV[i % 4] }}>{nm.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</i><b>{nm}</b><small>{id}</small></span>; })}</div>
          <span className="hstatus"><i className={ok === null ? "" : ok ? "on" : "off"} />{ok === null ? "connecting…" : ok ? (net.stale ? "Saved data (server unreachable)" : "API connected") : "API offline: start the backend"}</span></div>
      </section>

      <section className="hsec"><h2>Choose a part</h2><p>Each card says what it is, what you can do, and what to show.</p>
        <div className="pcards">
          <Card c="#14b8a6" tag="OEL · Part 1" icon="brain" title="LLM Agent" line="20 commands in plain language"
            points={["Pick one of 20 saved requests, easiest first, or type your own", "Watch it step by step: prompt, the LLM's JSON, the validator, the real tool run, the answer", "Works with Gemini, Groq, OpenRouter, or the built-in simulator", "Send the result to the map with Plan or Plan & run"]}
            demo="run request 1, show the JSON and the validator tick, then press Plan & run on the map." go="/agent" label="Open the LLM Agent" />
          <Card c="#f97316" tag="OEL · Part 2" icon="map" title="Planning dashboard" line="The planners running on the city map"
            points={["BFS, UCS, Greedy and A* with our own heuristic, on the official instance", "Twists: fuel, wind drift, rush hour, traffic; a rival interceptor and slips with replanning", "Run, Step, Plan, benchmark all algorithms, labs and viva mode", "Change the city with the generator: the map updates as you move the sliders"]}
            demo="pick A*, press Run, watch the truck and the replans, then open Benchmark." go="/" label="Open the dashboard" />
          <Card c="#8b5cf6" tag="Final project" icon="truck" title="Control Tower" line="A delivery company: fleet, risk, rival, dispatcher"
            points={["Task 1 rival (Alpha-Beta), Task 2 fleet CSP, Task 3 Bayesian risk, Task 4 full-day simulation and LLM dispatcher", "A guided live demo with speaker notes, 5 to 7 minutes", "C0, C1 and C2 compared with 95% confidence intervals", "One command reproduces every table and figure: python run_tower.py"]}
            demo="press Start demo and follow the presenter bar." go="/tower" label="Open the Control Tower"
            extra={<button className="pbtn ghost" onClick={() => router.push("/tower#start")}><Icon name="play" size={15} />Start live demo</button>} />
        </div>
      </section>

      <section className="hsec"><h2>How the three parts connect</h2><p>The OEL planner is the core; everything else calls it.</p>
        <div className="flowrow">
          <div className="fl" style={{ ["--c" as any]: "#14b8a6" }}><b>① LLM Agent</b><small>A sentence becomes validated JSON arguments for the planner tool</small></div>
          <div className="flarrow"><span>→</span>Plan on the map</div>
          <div className="fl" style={{ ["--c" as any]: "#f97316" }}><b>② Planning dashboard</b><small>A*, UCS, BFS, Greedy with twists, rival and slips: the OEL core</small></div>
          <div className="flarrow"><span>→</span>plan(start, goals) and cost(a, b)</div>
          <div className="fl" style={{ ["--c" as any]: "#8b5cf6" }}><b>③ Control Tower</b><small>Schedules a fleet, adds risk-aware costs, a rival and an LLM dispatcher</small></div>
        </div>
      </section>

      <section className="hsec"><h2>Which one do I open?</h2><p>If someone asks you to show…</p>
        <div className="choose">
          {[["#14b8a6", "①", "the 20 LLM commands", "LLM Agent", "/agent"], ["#f97316", "②", "the planner running and the truck driving", "Planning dashboard", "/"], ["#8b5cf6", "③", "the final project and its four tasks", "Control Tower", "/tower"]].map(([c, n, q, a, p]) => <button key={n} className="ch" style={{ ["--c" as any]: c }} onClick={() => router.push(p)}><i>{n}</i><span><b>{q}</b><small>Open {a}</small></span></button>)}
        </div>
      </section>
      <footer className="hfoot">{stamp}</footer>
    </div>
  );
}
