"use client";
import React, { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { BarChart, Sparkbar, ErrorLine } from "./charts";

export function GameBoard({ inst, slipDefault, weights }: { inst: any; slipDefault: number; weights?: any }) {
  const [slip, setSlip] = useState(slipDefault); const [depth, setDepth] = useState(3); const [seed, setSeed] = useState(1); const [ab, setAb] = useState(true);
  const [rec, setRec] = useState<any>(null); const [k, setK] = useState(0); const [playing, setPlaying] = useState(false); const [busy, setBusy] = useState(false);
  const timer = useRef<any>(null);
  useEffect(() => setSlip(slipDefault), [slipDefault]);
  useEffect(() => { clearInterval(timer.current); if (playing && rec) timer.current = setInterval(() => setK((x) => { if (x >= rec.frames.length - 1) { setPlaying(false); return x; } return x + 1; }), 650); return () => clearInterval(timer.current); }, [playing, rec]);
  async function run() { setBusy(true); const r = await api("/api/game/play", { slip, agent_depth: depth, seed, use_alphabeta: ab, weights: weights || undefined }); setRec(r); setK(0); setPlaying(false); setBusy(false); }
  const f = rec?.frames?.[k]; const W = rec?.window || inst?.game?.window || 7; const cell = 34;
  const blocked = new Set((rec?.blocked || inst?.game?.blocked || []).map((c: number[]) => c.join(","))); const parcel = (rec?.parcel || inst?.game?.parcel || [3, 3]).join(",");
  const trailA = rec ? rec.frames.slice(0, k + 1).map((x: any) => x.a_to) : [], trailR = rec ? rec.frames.slice(0, k + 1).map((x: any) => x.r_to) : [];
  const cx = (c: number[]) => c[1] * cell + cell / 2, cy = (c: number[]) => c[0] * cell + cell / 2;
  return (
    <div>
      <div className="row" style={{ marginBottom: 8 }}>
        <label className="inl">slip <b>{slip.toFixed(2)}</b><input type="range" min={0} max={0.5} step={0.01} value={slip} onChange={(e) => setSlip(+e.target.value)} /></label>
        <label className="inl">agent depth <b>{depth}</b><input type="range" min={2} max={6} value={depth} onChange={(e) => setDepth(+e.target.value)} /></label>
        <label className="inl">seed <input type="number" value={seed} onChange={(e) => setSeed(+e.target.value)} style={{ width: 70 }} /></label>
        <label className="inl"><input type="checkbox" checked={ab} onChange={(e) => setAb(e.target.checked)} /> Alpha-Beta moves</label>
        <button className="p" onClick={run} disabled={busy}>{busy ? "…" : "Play a game"}</button>
      </div>
      {rec ? (
        <div className="split">
          <div>
            <svg viewBox={`0 0 ${W * cell} ${W * cell}`} style={{ width: "100%", maxWidth: 360, background: "var(--bg)", borderRadius: 10, border: "1px solid var(--bd)" }}>
              {Array.from({ length: W * W }).map((_, i) => { const r = Math.floor(i / W), c = i % W, key = `${r},${c}`; return <rect key={i} x={c * cell + 1} y={r * cell + 1} width={cell - 2} height={cell - 2} rx={5} fill={blocked.has(key) ? "#475569" : "var(--pn)"} stroke="var(--bd)" />; })}
              <polyline points={trailA.map((c: number[]) => `${cx(c)},${cy(c)}`).join(" ")} fill="none" stroke="#3b82f6" strokeWidth={3} opacity={0.45} />
              <polyline points={trailR.map((c: number[]) => `${cx(c)},${cy(c)}`).join(" ")} fill="none" stroke="#ef4444" strokeWidth={3} opacity={0.45} />
              {(() => { const [r, c] = parcel.split(",").map(Number); return <g><rect x={c * cell + 7} y={r * cell + 7} width={cell - 14} height={cell - 14} rx={4} fill="#f59e0b" stroke="#fff" /><text x={c * cell + cell / 2} y={r * cell + cell / 2 + 4} fontSize={12} textAnchor="middle" fill="#fff"></text></g>; })()}
              {f && <><circle cx={cx(f.r_to)} cy={cy(f.r_to)} r={11} fill="#dc2626" stroke="#fff" strokeWidth={2} /><circle cx={cx(f.a_to)} cy={cy(f.a_to)} r={11} fill="#2563eb" stroke="#fff" strokeWidth={2} />
                {f.slipped && <><line x1={cx(f.a_from)} y1={cy(f.a_from)} x2={cx(f.planned)} y2={cy(f.planned)} stroke="#f59e0b" strokeDasharray="4 3" strokeWidth={2} /><text x={cx(f.a_to)} y={cy(f.a_to) - 14} fontSize={11} textAnchor="middle">↯ slip</text></>}</>}
            </svg>
            <div className="row" style={{ marginTop: 8 }}>
              <button onClick={() => setK(Math.max(0, k - 1))}></button><button onClick={() => setPlaying(!playing)}>{playing ? "" : "▶ "}</button><button onClick={() => setK(Math.min(rec.frames.length - 1, k + 1))}>▶ |</button>
              <input type="range" min={0} max={rec.frames.length - 1} value={k} onChange={(e) => setK(+e.target.value)} style={{ flex: 1 }} />
              <span className="mu">turn {k + 1}/{rec.frames.length}</span>
            </div>
            <p className={rec.outcome === "win" ? "ok" : "bad"}><b>Outcome: {rec.outcome.toUpperCase()}</b> <span className="mu">· rival {rec.rival_type} · {rec.stamp}</span></p>
          </div>
          <div>
            {f && <>
              <h4>Search effort this turn</h4>
              <BarChart items={[{ label: "Minimax", value: f.mm_nodes, color: "#f59e0b" }, { label: "Alpha-Beta", value: f.ab_nodes, color: "#22c55e" }]} unit=" nodes" height={80} />
              <p className="mu">pruning saved {Math.round(100 * (1 - f.ab_nodes / Math.max(1, f.mm_nodes)))}% of the nodes at this position</p>
              <h4>Evaluation features (weighted)</h4>
              <Sparkbar labels={Object.keys(f.features)} values={Object.values(f.features).map((x: any) => x.weighted)} />
              <h4>Move values (Alpha-Beta root)</h4>
              <table><tbody>{Object.entries(f.values).map(([m, v]: any) => <tr key={m}><td>{m}</td><td>{String(Math.round(v * 10) / 10)}</td></tr>)}</tbody></table>
            </>}
          </div>
        </div>
      ) : <span className="mu">Press “Play a game” to record one game turn by turn (slips, node counts, evaluation features).</span>}
    </div>
  );
}

const WKEYS = ["race_lead", "keep_away", "progress", "mobility"];

export default function GameLab({ inst, slipDefault, auto = false, onConsumed }: { inst: any; slipDefault: number; auto?: boolean; onConsumed?: () => void }) {
  const [w, setW] = useState<any>(inst.weights); const [batch, setBatch] = useState<any>(null); const [sweep, setSweep] = useState<any>(null); const [tune, setTune] = useState<any>(null); const [busy, setBusy] = useState("");
  useEffect(() => setW(inst.weights), [inst]);
  const run = async (k: string, f: () => Promise<void>) => { setBusy(k); try { await f(); } finally { setBusy(""); } };
  useEffect(() => { if (auto) { onConsumed?.(); } if (auto) run("batch", async () => setBatch(await api("/api/game", { depth: inst.rival_depth, games: 30, slip: slipDefault, weights: w }))); }, [auto]);
  return (
    <div>
      <h4>Your evaluation function – edit the weights and replay a game</h4>
      <div className="split">{WKEYS.map((k) => <label key={k}>{k.replace("_", " ")} <b>{(+w[k]).toFixed(1)}</b><input type="range" min={0} max={5} step={0.5} value={w[k]} onChange={(e) => setW({ ...w, [k]: +e.target.value })} /></label>)}</div>
      <div className="row" style={{ marginBottom: 10 }}>
        <button onClick={() => run("tune", async () => setTune(await api("/api/game/tune", { slip: 0.4, games: 8 })))} disabled={!!busy}>{busy === "tune" ? "Tuning (16 weight sets)…" : "Tune weights (grid search)"}</button>
        <button onClick={() => setW(inst.weights)}>reset to instance weights</button></div>
      {tune && <><table><thead><tr><th>race_lead</th><th>keep_away</th><th>progress</th><th>mobility</th><th>win</th><th>loss</th><th>turns</th><th></th></tr></thead><tbody>{tune.top.map((t: any, i: number) => <tr key={i}><td>{t.race_lead}</td><td>{t.keep_away}</td><td>{t.progress}</td><td>{t.mobility}</td><td>{t.win_rate.toFixed(2)}</td><td>{t.loss_rate.toFixed(2)}</td><td>{t.avg_turns}</td><td><button onClick={() => setW({ race_lead: t.race_lead, keep_away: t.keep_away, progress: t.progress, mobility: t.mobility })}>use</button></td></tr>)}</tbody></table></>}
      <GameBoard inst={inst} slipDefault={slipDefault} weights={w} />
      <h4>Batch: pruning table + 30 games (Wilson 95% CI)</h4>
      <button className="p" disabled={!!busy} onClick={() => run("batch", async () => setBatch(await api("/api/game", { depth: inst.rival_depth, games: 30, slip: slipDefault, weights: w })))}>{busy === "batch" ? "Playing 30 games…" : "Run pruning table + 30 games"}</button>
      {batch && <><table><thead><tr><th>depth</th><th>Minimax</th><th>AB no order</th><th>AB our order</th><th>saved %</th></tr></thead><tbody>{batch.pruning.map((r: any) => <tr key={r.depth}><td>{r.depth}</td><td>{r.minimax_nodes}</td><td>{r.alphabeta_no_ordering}</td><td>{r.alphabeta_our_ordering}</td><td>{r.saved_pct_our_ordering}</td></tr>)}</tbody></table>
        <p>30 games, slip {slipDefault.toFixed(2)}: win <b>{batch.summary.win_rate}</b> [{batch.summary.win_ci.join(", ")}] · draw {batch.summary.draw_rate} · loss <b>{batch.summary.loss_rate}</b> [{batch.summary.loss_ci.join(", ")}] · replans/game {batch.summary.avg_slips_replans} · turns {batch.summary.avg_turns}</p></>}
      <h4>What breaks as slip grows? (win / loss rate sweep)</h4>
      <button disabled={!!busy} onClick={() => run("sweep", async () => setSweep(await api("/api/game/sweep", { games: 20, weights: w })))}>{busy === "sweep" ? "Sweeping…" : "Slip sweep 0 → 0.5 (20 games each)"}</button>
      {sweep && <div className="split"><div><ErrorLine xLabel="slip" yLabel="win rate" color="#22c55e" fmt={(v) => v.toFixed(2)} rows={sweep.rows.map((r: any) => ({ x: r.slip, y: r.win_rate, lo: r.win_ci[0], hi: r.win_ci[1] }))} /></div><div><ErrorLine xLabel="slip" yLabel="loss rate" color="#ef4444" fmt={(v) => v.toFixed(2)} rows={sweep.rows.map((r: any) => ({ x: r.slip, y: r.loss_rate, lo: r.loss_ci[0], hi: r.loss_ci[1] }))} /></div></div>}
    </div>
  );
}
