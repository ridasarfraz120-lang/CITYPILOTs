"use client";
import Typed from "./Typed";
import { Step, pretty, parse } from "./types";

const ALGO: Record<string, string> = { astar: "A*", ucs: "UCS", bfs: "BFS", greedy: "Greedy" };

/** The waybill: every round of the agent in order, then the result and the hand-off to the map. */
export default function RunTimeline({ steps, secs, llmLabel, text, err, done, planned, onOpenMap }: { steps: Step[]; secs: string; llmLabel: string; text?: string; err: string; done: any; planned: any; onOpenMap: (args: any, mode: "plan" | "run") => void }) {
  const a = planned?.args || {};
  return (
    <div className="tl">
      <div className="tlcap"><b>Live run</b><span className="mu">{text}</span></div>
      {steps.map((s) => {
        const rep = s.reply, v = s.validation, t = s.tool;
        return (
          <div key={s.n + "-" + (s.retry ? "r" : "")} className="tlstep">
            <div className="tlhead"><span className="num">{s.n}</span><b>{s.retry ? "Ask the LLM again, with the validator's feedback" : "Ask the LLM"}</b></div>
            <details className="tlbox"><summary>Prompt sent to the LLM</summary><pre className="code">{s.prompt}</pre></details>
            <div className="tlbox">
              {s.waiting ? <div className="wait">Waiting for {llmLabel}, {secs} s<i className="sweep" /></div> : rep && <>
                <div className="rowline"><b>LLM replied</b><span className="mu">{(rep.ms / 1000).toFixed(2)} s</span>{rep.llm_error && <span className="badge bad">LLM error</span>}</div>
                <p className="thought">{rep.thought ? <Typed text={rep.thought} /> : <i className="mu">(no thought)</i>}</p>
                <div className="rowline"><span className="mu">Action</span><b className="act">{rep.action}</b></div><pre className="code">{pretty(rep.args)}</pre>
                {rep.raw && <details><summary>Raw text from the model</summary><pre className="code">{rep.raw}</pre></details>}</>}
            </div>
            {v && <div className={`tlbox verdict ${v.ok ? "good" : "badbox"}`}>{v.skipped ? "Validation is off: the call runs exactly as the LLM wrote it."
              : v.ok ? <span className="okline"><svg className="tick" viewBox="0 0 16 16" width="16" height="16"><path d="M3 8.5l3.2 3.2L13 4.8" /></svg>Validator: call accepted</span>
              : <><b>Validator: call rejected</b>{v.errors.map((x: string, i: number) => <div key={i}>{x}</div>)}<div className="mu">{v.aborted ? "Too many rejections, so the run stopped." : "The errors go back to the LLM as feedback."}</div></>}</div>}
            {t && <div className="tlbox"><div className="rowline"><b>{t.final ? "Final answer" : `Tool run: ${t.action}`}</b><span className="mu">{t.ms} ms</span></div><pre className="code">{pretty(t.args)}</pre>
              {!t.final && <><div className="mu">Observation, sent back to the LLM</div><pre className="code obsb">{pretty(t.data ?? parse(t.observation))}</pre></>}</div>}
          </div>);
      })}
      {err && <p className="bad">{err}</p>}
      {done && <div className="card final"><b>Finished</b><span className="mu">{done.steps} LLM calls, {done.tool_calls} {done.tool_calls === 1 ? "tool" : "tools"} run, {done.rejected} rejected, {(done.total_ms / 1000).toFixed(1)} s in total</span>
        <p>{done.answer?.summary}</p>{done.answer?.within_budget != null && <span className="mu">Within budget: {String(done.answer.within_budget)}</span>}</div>}
      {done && planned && <div className="card handoff"><b>Open this plan on the map</b>
        <dl className="spec"><dt>Algorithm</dt><dd>{ALGO[a.algorithm || "astar"] || a.algorithm}</dd>
          {a.first_stop != null && <><dt>First stop</dt><dd>{a.first_stop}</dd></>}{a.order?.length > 0 && <><dt>Stop order</dt><dd>{a.order.join(", ")}</dd></>}
          {a.avoid_terrain?.length > 0 && <><dt>Avoid</dt><dd>{a.avoid_terrain.join(", ")}</dd></>}{a.twists?.length > 0 && <><dt>Twists</dt><dd>{a.twists.join(", ")}</dd></>}
          {a.fuel_capacity != null && <><dt>Fuel capacity</dt><dd>{a.fuel_capacity}</dd></>}{planned.data?.cost != null && <><dt>Plan found by the tool</dt><dd>cost {planned.data.cost} over {planned.data.moves} moves</dd></>}</dl>
        <p className="mu">The map opens with these settings applied. Plan draws the route; Plan and run also drives the truck along it.</p>
        <div className="row"><button className="p" onClick={() => onOpenMap(planned.args, "plan")}>Plan on the map</button><button className="p" onClick={() => onOpenMap(planned.args, "run")}>Plan &amp; run on the map</button></div></div>}
      {done && !planned && !err && <p className="mu">This request did not plan a route (for example a fuel question), so there is nothing to open on the map. Try one of the requests that starts with "Plan".</p>}
    </div>
  );
}
