"use client";
import { useEffect, useState } from "react";
import Icon from "../ui/Icon";

const STAGES = [{ icon: "request", label: "Request" }, { icon: "message", label: "LLM" }, { icon: "shield", label: "Validator" }, { icon: "wrench", label: "Tool" }, { icon: "flag", label: "Answer" }];

function Truck() {
  return (
    <svg viewBox="0 0 44 26" width="44" height="26" aria-hidden="true">
      <rect x="1" y="3" width="25" height="14" rx="2" fill="currentColor" /><path d="M27 8h8.5l6 5.5V17H27z" fill="currentColor" opacity=".8" /><path d="M31 10h4.2l3 3H31z" fill="var(--bar)" />
      {[10, 34].map((cx) => <g key={cx} className="wheel"><circle cx={cx} cy="20" r="4" fill="var(--bar)" stroke="currentColor" strokeWidth="2" /><path d={`M${cx - 2.6} 20h5.2`} stroke="currentColor" strokeWidth="1.6" /></g>)}
    </svg>
  );
}

/** The one animated moment of the page: the truck drives along the road to the stage the agent is really in.
 *  stage 0 request, 1 LLM, 2 validator, 3 tool, 4 answer. A rejected call sends the truck back to the LLM. */
export default function DispatchRoad({ stage, busy, finished, failed, status }: { stage: number; busy: boolean; finished: boolean; failed: boolean; status: string }) {
  const [moving, setMoving] = useState(false);
  useEffect(() => { setMoving(true); const t = setTimeout(() => setMoving(false), 850); return () => clearTimeout(t); }, [stage]);
  const pct = stage * 25;
  return (
    <div className="dline" role="status" aria-live="polite">
      <div className={`dtrack ${moving ? "moving" : ""}`}>
        <div className="road"><i className="lane" /><i className="lanefill" style={{ width: pct + "%" }} /></div>
        {STAGES.map((s, i) => {
          const cls = finished || i < stage ? "done" : i === stage ? (failed ? "fail" : "active") : "";
          return (<div key={s.label} className={`stop ${cls}`} style={{ left: i * 25 + "%" }}><span className="sign"><Icon name={s.icon} size={18} /></span><span className="slab">{s.label}</span></div>);
        })}
        <div className={`truck ${busy && !moving ? "idle" : ""}`} style={{ left: pct + "%" }}><Truck /></div>
      </div>
      <div className="dstatus">{busy && <i className="sweep" />}<span>{status}</span></div>
    </div>
  );
}
