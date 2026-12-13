"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { pct } from "../../lib/tower";
import { Panel, Stat, Busy, CIBar } from "./common";

export default function RivalTab({ inst, preset }: { inst: any; preset?: any }) {
  const [rep, setRep] = useState<any>(null); const [tr, setTr] = useState<any>(null); const [seed, setSeed] = useState(preset?.seed ?? 3); const [i, setI] = useState(0); const [play, setPlay] = useState(true); const [slip, setSlip] = useState<number | null>(null);
  const timer = useRef<any>(null);
  useEffect(() => { api("/api/tower/rival/report?games=40").then(setRep).catch(() => {}); }, []);
  useEffect(() => { api(`/api/tower/rival/trace?seed=${seed}${slip != null ? `&slip=${slip}` : ""}`).then((t) => { setTr(t); setI(0); setPlay(true); }).catch(() => {}); }, [seed, slip]);
  useEffect(() => {
    if (!play || !tr) return; timer.current = setInterval(() => setI((x) => { if (x >= tr.frames.length - 1) { setPlay(false); return x; } return x + 1; }), 700); return () => clearInterval(timer.current);
  }, [play, tr]);
  if (!rep || !tr) return <Busy text="Playing the rival games…" />;
  const f = tr.frames[Math.min(i, tr.frames.length - 1)]; const N = tr.window; const blocked = new Set(tr.blocked.map((b: number[]) => b.join(",")));
  const s = rep.summary; const maxNodes = Math.max(...rep.pruning.map((r: any) => r.minimax_nodes));
  const end = tr.frames[tr.frames.length - 1].event; const ended = i >= tr.frames.length - 1;
  return (
    <div className="tgrid two">
      <div className="tcol">
        <Panel title="One game, move by move" sub={`Your vehicle searches ${3} plies with Alpha-Beta; the ${rep.rival_type} rival searches ${rep.rival_depth}`}>
          <div className="board" style={{ gridTemplateColumns: `repeat(${N}, 1fr)` }} role="img" aria-label="rival game board">
            {Array.from({ length: N * N }).map((_, k) => { const r = Math.floor(k / N), c = k % N; const key = `${r},${c}`; const isA = f.agent[0] === r && f.agent[1] === c, isR = f.rival[0] === r && f.rival[1] === c, isP = tr.parcel[0] === r && tr.parcel[1] === c;
              return <div key={k} className={`bc ${blocked.has(key) ? "blk" : ""} ${isP ? "par" : ""}`}>{isP && !isA && !isR && <span className="flag">parcel</span>}{isA && <span className={`tok me ${f.slipped ? "slip" : ""}`}>you</span>}{isR && <span className="tok rv">{rep.rival_type[0].toUpperCase()}</span>}</div>; })}
          </div>
          <div className="player"><button onClick={() => { if (ended) setI(0); setPlay(!play); }}>{play ? "Pause" : ended ? "Replay" : "Play"}</button>
            <button onClick={() => { setPlay(false); setI(Math.max(0, i - 1)); }} aria-label="previous move">Back</button><button onClick={() => { setPlay(false); setI(Math.min(tr.frames.length - 1, i + 1)); }} aria-label="next move">Step</button>
            <button onClick={() => setSeed(seed + 1)}>New game</button></div>
          <div className="gamelog">
            <div><span className="tag">turn {f.turn}</span>{f.slipped && <span className="tag warn">slipped, plans again</span>}{ended && <span className={`tag ${end === "win" ? "good" : end === "loss" ? "bad" : ""}`}>{end}</span>}</div>
            {f.nodes != null && <p>Alpha-Beta searched <b>{f.nodes}</b> nodes. Move values: {Object.entries(f.values || {}).map(([k, v]) => `(${k}) ${v}`).join("  ")}</p>}
          </div>
          <label className="inl">Slip probability <input type="range" min={0} max={0.5} step={0.02} value={slip ?? rep.slip} onChange={(e) => setSlip(+e.target.value)} /> <b>{(slip ?? rep.slip).toFixed(2)}</b></label>
        </Panel>
        <Panel title="Evaluation function" sub="Our own score of a position, four features, weights tuned by a small grid experiment">
          <table className="mini"><thead><tr><th>Feature</th><th>Weight</th></tr></thead><tbody>{Object.entries(rep.weights).map(([k, v]: any) => <tr key={k}><td>{k.replace("_", " ")}</td><td>{v}</td></tr>)}</tbody></table>
          <ul className="feat">{rep.features.map((x: string) => <li key={x}>{x}</li>)}</ul>
          <details><summary>Weight tuning: best 8 of 16 combinations</summary><table className="mini"><thead><tr><th>lead</th><th>away</th><th>prog</th><th>mob</th><th>win</th><th>loss</th></tr></thead><tbody>{rep.tuning.map((t: any, k: number) => <tr key={k}><td>{t.race_lead}</td><td>{t.keep_away}</td><td>{t.progress}</td><td>{t.mobility}</td><td>{pct(t.win_rate)}</td><td>{pct(t.loss_rate)}</td></tr>)}</tbody></table></details>
        </Panel>
      </div>
      <div className="tcol wide">
        <Panel title={`${s.games} games against the ${rep.rival_type}`} sub={`slip ${rep.slip}, 95% Wilson confidence intervals`}>
          <div className="wdl">{[["Wins", s.win_rate, s.win_ci, "#1f9d4b"], ["Draws", s.draw_rate, s.draw_ci, "#8b95a1"], ["Losses", s.loss_rate, s.loss_ci, "#c0392b"]].map(([n, v, c, col]: any) => <div key={n}><span>{n}</span><b>{pct(v)}</b><CIBar m={[v, c[0], c[1]]} color={col} fmt={(x) => pct(x)} /><small>{pct(c[0])} to {pct(c[1])}</small></div>)}</div>
          <div className="stats"><Stat label="Games that needed a replan" value={pct(s.replan_rate)} sub={`${s.games_with_replan} of ${s.games}`} /><Stat label="Replans per game" value={s.replans_per_game_ci[0]} sub={`CI ${s.replans_per_game_ci[1]} to ${s.replans_per_game_ci[2]}`} /><Stat label="Average length" value={s.avg_turns} sub="turns" /></div>
        </Panel>
        <Panel title="Nodes searched: Minimax vs Alpha-Beta" sub="Alpha-Beta returns exactly the same value as Minimax (checked on every row)">
          <table className="mini"><thead><tr><th>Depth</th><th>Minimax</th><th>Alpha-Beta</th><th>Alpha-Beta + our move ordering</th><th>Saved</th></tr></thead><tbody>
            {rep.pruning.map((r: any) => { const w = (n: number) => `${(Math.log10(n + 1) / Math.log10(maxNodes + 1)) * 100}%`; return <tr key={r.depth}><td>{r.depth}</td><td>{r.minimax_nodes.toLocaleString()}<i className="nbar" style={{ width: w(r.minimax_nodes) }} /></td><td>{r.alphabeta_no_ordering.toLocaleString()}<i className="nbar" style={{ width: w(r.alphabeta_no_ordering) }} /></td><td>{r.alphabeta_our_ordering.toLocaleString()}<i className="nbar ab" style={{ width: w(r.alphabeta_our_ordering) }} /></td><td>{r.saved_pct_our_ordering}%</td></tr>; })}</tbody></table>
        </Panel>
        <div className="tgrid two tight">
          <Panel title="Effect of slipping"><table className="mini"><thead><tr><th>Slip</th><th>Win</th><th>Loss</th><th>Replans</th></tr></thead><tbody>{rep.by_slip.map((r: any) => <tr key={r.slip}><td>{r.slip}</td><td>{pct(r.win_rate)} <small>{pct(r.win_ci[0])}-{pct(r.win_ci[1])}</small></td><td>{pct(r.loss_rate)}</td><td>{r.avg_slips_replans}</td></tr>)}</tbody></table></Panel>
          <Panel title="Effect of our search depth"><table className="mini"><thead><tr><th>Depth</th><th>Win</th><th>Loss</th><th>Turns</th></tr></thead><tbody>{rep.by_agent_depth.map((r: any) => <tr key={r.agent_depth}><td>{r.agent_depth}</td><td>{pct(r.win_rate)} <small>{pct(r.win_ci[0])}-{pct(r.win_ci[1])}</small></td><td>{pct(r.loss_rate)}</td><td>{r.avg_turns}</td></tr>)}</tbody></table></Panel>
        </div>
      </div>
    </div>
  );
}
