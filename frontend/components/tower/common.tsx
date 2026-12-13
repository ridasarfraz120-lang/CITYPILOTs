"use client";
import { useEffect, useRef, useState, ReactNode } from "react";
import Icon from "../ui/Icon";
import { TERRAIN_COL, riskColor, VCOL, zoneIndex, pct, useCityMap, buildCityGrid } from "../../lib/tower";

export type Layers = {
  zones?: number[]; routes?: { path: number[][]; color: string; width?: number; dash?: boolean; alpha?: number }[];
  pins?: { cell: number[]; label: string; color: string; state?: "ok" | "late" | "bad" | "wait" }[]; dots?: { cell: number[]; color: string; label?: string; ring?: boolean; square?: boolean }[];
  closed?: number[][]; depot?: number[]; glow?: number[][];
};

function paintOverlays(g: CanvasRenderingContext2D, inst: any, layers: Layers, cs: number, k: number) {
  const N = inst.rows, M = inst.cols; const ctr = (p: number[]) => [(p[1] + 0.5) * cs, (p[0] + 0.5) * cs];
  if (layers.zones) {
    for (let z = 0; z < 9; z++) { const zr = Math.floor(z / 3), zc = z % 3; const x0 = Math.round((zc * M) / 3) * cs, x1 = Math.round(((zc + 1) * M) / 3) * cs, y0 = Math.round((zr * N) / 3) * cs, y1 = Math.round(((zr + 1) * N) / 3) * cs;
      g.fillStyle = riskColor(layers.zones[z], 0.36); g.fillRect(x0, y0, x1 - x0, y1 - y0); g.strokeStyle = "rgba(20,26,50,.6)"; g.lineWidth = 1.5 * k; g.strokeRect(x0 + k, y0 + k, x1 - x0 - 2 * k, y1 - y0 - 2 * k);
      const lab = pct(layers.zones[z]); g.font = `700 ${Math.max(12 * k, cs * 1.2)}px IBM Plex Sans, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2, wd = g.measureText(lab).width + 14 * k;
      g.fillStyle = "rgba(255,255,255,.88)"; g.beginPath(); g.roundRect(tx - wd / 2, ty - 12 * k, wd, 24 * k, 12 * k); g.fill(); g.fillStyle = "#14193a"; g.fillText(lab, tx, ty + k * 0.5); }
  }
  (layers.closed || []).forEach(([r, c]) => { g.fillStyle = "rgba(30,30,30,.85)"; g.fillRect(c * cs, r * cs, cs, cs); g.strokeStyle = "#f2c200"; g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(c * cs, r * cs + cs); g.lineTo(c * cs + cs, r * cs); g.stroke(); });
  (layers.routes || []).forEach((rt) => {
    if (!rt.path || rt.path.length < 2) return; g.save(); g.globalAlpha = rt.alpha ?? 0.95; g.lineJoin = "round"; g.lineCap = "round"; if (rt.dash) g.setLineDash([cs * 0.7, cs * 0.5]);
    g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = Math.max(3 * k, cs * (rt.width ?? 0.42)) + 2.5 * k; g.beginPath(); rt.path.forEach((p, i) => { const [x, y] = ctr(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    g.strokeStyle = rt.color; g.lineWidth = Math.max(2 * k, cs * (rt.width ?? 0.42)); g.beginPath(); rt.path.forEach((p, i) => { const [x, y] = ctr(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.restore();
  });
  if (layers.depot) { const [x, y] = ctr(layers.depot); const dz = Math.min(cs * 0.9, 14 * k); g.save(); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 6 * k; g.fillStyle = "#171d21"; g.beginPath(); g.roundRect(x - dz, y - dz, dz * 2, dz * 2, 4 * k); g.fill(); g.restore(); g.fillStyle = "#fbbf24"; g.font = `700 ${Math.max(10 * k, Math.min(dz * 1.3, cs * 1.15))}px IBM Plex Sans Condensed, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("D", x, y + k); }
  (layers.pins || []).forEach((p) => {
    const [x, y] = ctr(p.cell); const R = Math.min(13 * k, Math.max(7 * k, cs * 0.85)); const col = p.state === "ok" ? "#1f9d4b" : p.state === "late" ? "#d98a00" : p.state === "bad" ? "#6b7280" : p.color;
    g.save(); g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 5 * k; g.shadowOffsetY = 2 * k; g.beginPath(); g.arc(x, y - R * 0.2, R, 0, Math.PI * 2); g.fillStyle = col; g.fill(); g.restore(); g.lineWidth = 2 * k; g.strokeStyle = "#fff"; g.stroke();
    g.fillStyle = "#fff"; g.font = `700 ${Math.max(8 * k, R * 1.0)}px IBM Plex Sans, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(p.state === "ok" ? "✓" : p.state === "bad" ? "×" : p.label, x, y - R * 0.2 + 0.5 * k);
  });
  (layers.dots || []).forEach((d) => {
    const [x, y] = ctr(d.cell); const R = Math.min(11 * k, Math.max(6 * k, cs * 0.75)); g.beginPath();
    if (d.square) g.roundRect(x - R, y - R, R * 2, R * 2, 3 * k); else g.arc(x, y, R, 0, Math.PI * 2);
    g.save(); g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 6 * k; g.shadowOffsetY = 2 * k; g.fillStyle = d.color; g.fill(); g.restore(); g.lineWidth = (d.ring ? 3 : 2) * k; g.strokeStyle = d.ring ? "#f2c200" : "#fff"; g.stroke();
    if (d.label) { g.fillStyle = "#fff"; g.font = `700 ${Math.max(8 * k, R * 0.95)}px IBM Plex Sans, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(d.label, x, y + 0.5 * k); }
  });
}

/** The city as a canvas. The background is the same detailed map as the main page (roads, buildings, trees, water, moving cars);
 *  routes, parcels, vehicles and risk zones are painted on top. */
export function CityCanvas({ inst, layers, onCell, stamp }: { inst: any; layers: Layers; onCell?: (r: number, c: number) => void; stamp?: string }) {
  const ref = useRef<HTMLCanvasElement>(null); const wrap = useRef<HTMLDivElement>(null); const [w, setW] = useState(560); const ready = useCityMap(); const lay = useRef(layers); lay.current = layers;
  useEffect(() => {
    const el = wrap.current; if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { const x = Math.floor(el.clientWidth); if (x > 80) setW((p) => (Math.abs(p - x) > 4 ? x : p)); }); ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const cv = ref.current; if (!cv || !inst?.terrain) return; const N = inst.rows, M = inst.cols; const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cs = Math.max(8, Math.floor((w * dpr) / M)); const k = cs / (w / M); cv.width = cs * M; cv.height = cs * N; const g = cv.getContext("2d"); if (!g) return; g.setTransform(1, 0, 0, 1, 0, 0);
    let G: any = null, bg: any = null;
    if (ready && window.CityMap) { try { G = buildCityGrid(inst); bg = window.CityMap.renderBase(G, cs, { night: false }); } catch { G = null; } }
    let raf = 0; const frame = (now: number) => {
      if (G && bg) { window.CityMap.draw(g, G, bg, cs, now, { cars: true }); }
      else { for (let r = 0; r < N; r++) for (let c = 0; c < M; c++) { g.fillStyle = TERRAIN_COL[inst.terrain[r][c]] || "#888"; g.fillRect(c * cs, r * cs, cs + 0.6, cs + 0.6); } }
      paintOverlays(g, inst, lay.current, cs, k);
      if (stamp && G && window.CityMap.stamp) window.CityMap.stamp(g, G, cs, stamp, "");
      if (G && bg && !document.hidden) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame); return () => cancelAnimationFrame(raf);
  }, [inst, w, ready, stamp]);
  return <div ref={wrap} className="citywrap"><canvas ref={ref} style={{ width: "100%", height: "auto", display: "block" }} onClick={(e) => {
    if (!onCell || !inst) return; const b = (e.target as HTMLCanvasElement).getBoundingClientRect(); const cs = b.width / inst.cols; onCell(Math.floor((e.clientY - b.top) / cs), Math.floor((e.clientX - b.left) / cs)); }} /></div>;
}

export function Panel({ title, sub, children, right, className = "" }: { title?: string; sub?: string; children: ReactNode; right?: ReactNode; className?: string }) {
  return <section className={`tp ${className}`}>{(title || right) && <header className="tph"><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>{right}</header>}{children}</section>;
}

/** Numbers count up when they change, so a result feels alive on the projector. */
function useCount(target: number, ms = 650) {
  const [v, setV] = useState(target); const from = useRef(target);
  useEffect(() => {
    if (typeof window === "undefined" || document.documentElement.dataset.anim === "off" || from.current === target) { setV(target); from.current = target; return; }
    const a = from.current, t0 = performance.now(); let raf = 0;
    const step = (t: number) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); setV(a + (target - a) * e); if (k < 1) raf = requestAnimationFrame(step); else from.current = target; };
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf);
  }, [target]);
  return v;
}
function Count({ text }: { text: string }) {
  const m = /^(-?\d+(?:\.\d+)?)(%?)$/.exec(text); const n = m ? parseFloat(m[1]) : 0; const dec = m && m[1].includes(".") ? m[1].split(".")[1].length : 0; const v = useCount(n);
  return <>{m ? v.toFixed(dec) + m[2] : text}</>;
}
export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: "good" | "bad" | "warn" }) {
  return <div className={`stat ${tone || ""}`}><span>{label}</span><b>{typeof value === "string" || typeof value === "number" ? <Count text={String(value)} /> : value}</b>{sub && <small>{sub}</small>}</div>;
}

export function Busy({ text }: { text: string }) {
  return <div className="busy" role="status"><span className="roadrun" aria-hidden="true"><Icon name="truck" size={22} /></span>{text}</div>;
}

/** Range bar for a mean with a 95% confidence interval on a 0..max scale. */
export function CIBar({ m, max = 1, color = "var(--ac)", fmt = (x: number) => x.toFixed(2) }: { m: number[]; max?: number; color?: string; fmt?: (x: number) => string }) {
  const p = (x: number) => `${Math.max(0, Math.min(100, (x / max) * 100))}%`;
  return <div className="cibar" title={`mean ${fmt(m[0])}, 95% CI ${fmt(m[1])} to ${fmt(m[2])}`}><i className="rng" style={{ left: p(m[1]), width: `calc(${p(m[2])} - ${p(m[1])})`, background: color }} /><i className="mean" style={{ left: p(m[0]) }} /></div>;
}

export function Gantt({ runs, events, slots, L, rush, deliveries, height = 30 }: { runs: any[]; events?: any[]; slots: number; L: number; rush: number[]; deliveries?: { t: number; v: number; status: string }[]; height?: number }) {
  const V = Math.max(1, ...runs.map((r) => r.vehicle_index + 1)); const W = 900, pad = 56, H = V * height + 30; const x = (t: number) => pad + (t / (slots * L)) * (W - pad - 8);
  return <svg viewBox={`0 0 ${W} ${H}`} className="gantt" role="img" aria-label="vehicle timeline">
    {Array.from({ length: slots }).map((_, s) => <g key={s}><rect x={x(s * L)} y={0} width={x(L) - x(0)} height={V * height} fill={rush.includes(s) ? "rgba(217,130,43,.16)" : s % 2 ? "rgba(120,130,140,.07)" : "transparent"} /><text x={x(s * L) + 4} y={V * height + 14} fontSize="11" fill="currentColor" opacity=".7">{s}</text></g>)}
    {Array.from({ length: V }).map((_, v) => <g key={v}><text x={6} y={v * height + height / 2 + 4} fontSize="12" fontWeight="600" fill={VCOL[v % VCOL.length]}>V{v + 1}</text><line x1={pad} x2={W - 8} y1={(v + 1) * height} y2={(v + 1) * height} stroke="currentColor" opacity=".12" /></g>)}
    {runs.map((r, i) => <rect key={i} x={x(r.start)} y={r.vehicle_index * height + 6} width={Math.max(3, x(r.end) - x(r.start))} height={height - 12} rx={3} fill={VCOL[r.vehicle_index % VCOL.length]} opacity=".78"><title>{`${r.vehicle} slot ${r.slot}: ${r.start} to ${r.end}`}</title></rect>)}
    {(deliveries || []).map((d, i) => <circle key={i} cx={x(d.t)} cy={d.v * height + height / 2} r={4.5} fill={d.status === "on_time" ? "#1f9d4b" : "#e0a000"} stroke="#fff" strokeWidth="1.5" />)}
    {(events || []).map((e, i) => <g key={i}><line x1={x(e.slot * L)} x2={x(e.slot * L)} y1={0} y2={V * height} stroke="#c0392b" strokeWidth="2" strokeDasharray="4 3" /><text x={x(e.slot * L) + 3} y={11} fontSize="10" fill="#c0392b" fontWeight="600">{String(e.event).replace("_", " ")}</text></g>)}
    <text x={W - 8} y={H - 2} fontSize="10" textAnchor="end" fill="currentColor" opacity=".6">slot (shaded = rush hour)</text>
  </svg>;
}
