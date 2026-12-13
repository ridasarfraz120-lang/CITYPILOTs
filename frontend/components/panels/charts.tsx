"use client";
import React from "react";

export function BarChart({ items, log = false, unit = "", height = 150 }: { items: { label: string; value: number; color?: string; err?: number }[]; log?: boolean; unit?: string; height?: number }) {
  const W = 420, pad = 26, bw = (W - pad * 2) / Math.max(1, items.length), f = (v: number) => (log ? Math.log10(Math.max(1, v) + 1) : v);
  const max = Math.max(1e-9, ...items.map((i) => f(i.value + (i.err || 0))));
  return (
    <svg viewBox={`0 0 ${W} ${height + 46}`} style={{ width: "100%", maxHeight: 230 }}>
      {items.map((it, i) => {
        const h = (f(it.value) / max) * height, x = pad + i * bw + bw * 0.15;
        return (<g key={i}>
          <rect x={x} y={height - h + 8} width={bw * 0.7} height={Math.max(1, h)} rx={3} fill={it.color || "var(--ac)"} opacity={0.9}><title>{it.label}: {it.value}{unit}</title></rect>
          {it.err ? <g stroke="var(--fg)" strokeWidth={1.4}><line x1={x + bw * 0.35} x2={x + bw * 0.35} y1={height - (f(it.value + it.err) / max) * height + 8} y2={height - (f(Math.max(0, it.value - it.err)) / max) * height + 8} /><line x1={x + bw * 0.25} x2={x + bw * 0.45} y1={height - (f(it.value + it.err) / max) * height + 8} y2={height - (f(it.value + it.err) / max) * height + 8} /></g> : null}
          <text x={x + bw * 0.35} y={height - h + 4 - (it.err ? 8 : 0)} fontSize={9} textAnchor="middle" fill="var(--fg)">{it.value >= 1000 ? Math.round(it.value / 100) / 10 + "k" : Math.round(it.value * 10) / 10}</text>
          <text x={x + bw * 0.35} y={height + 22} fontSize={8} textAnchor="end" fill="var(--mu)" transform={`rotate(-30 ${x + bw * 0.35} ${height + 22})`}>{it.label}</text>
        </g>);
      })}
      <line x1={pad} x2={W - pad} y1={height + 8} y2={height + 8} stroke="var(--bd)" />
      {log && <text x={4} y={12} fontSize={8} fill="var(--mu)">log scale</text>}
    </svg>
  );
}

export function LineChart({ series, marks = [], color = "var(--ac)", height = 90, label = "" }: { series: number[]; marks?: { i: number; c: string }[]; color?: string; height?: number; label?: string }) {
  const W = 420, pad = 22, max = Math.max(1, ...series), n = Math.max(1, series.length - 1);
  const pts = series.map((v, i) => `${pad + (i / n) * (W - 2 * pad)},${height - (v / max) * (height - 12) + 4}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${height + 18}`} style={{ width: "100%" }}>
      <line x1={pad} x2={W - pad} y1={height + 4} y2={height + 4} stroke="var(--bd)" /><line x1={pad} x2={pad} y1={4} y2={height + 4} stroke="var(--bd)" />
      {series.length > 1 && <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />}
      {marks.map((m, k) => m.i < series.length && <circle key={k} cx={pad + (m.i / n) * (W - 2 * pad)} cy={height - (series[m.i] / max) * (height - 12) + 4} r={3.2} fill={m.c} />)}
      <text x={pad + 2} y={height + 15} fontSize={8} fill="var(--mu)">{label} (max {Math.round(max)})</text>
    </svg>
  );
}

export function Gauge({ value, max, label, color = "#22c55e", warn = 0.25 }: { value: number; max: number; label: string; color?: string; warn?: number }) {
  const p = Math.max(0, Math.min(1, max ? value / max : 0));
  return (
    <div className="gauge" title={`${label}: ${Math.round(value)} / ${max}`}>
      <div className="gauge-top"><span>{label}</span><b>{Math.round(value)}/{max}</b></div>
      <div className="gauge-bar"><div style={{ width: `${p * 100}%`, background: p < warn ? "#ef4444" : color }} /></div>
    </div>
  );
}

export function Sparkbar({ values, labels, colors }: { values: number[]; labels: string[]; colors?: string[] }) {
  const max = Math.max(1, ...values.map(Math.abs));
  return (
    <div>{values.map((v, i) => (
      <div key={i} className="feat"><span>{labels[i]}</span>
        <div className="feat-bar"><div style={{ width: `${(Math.abs(v) / max) * 100}%`, background: v >= 0 ? (colors?.[i] || "#22c55e") : "#ef4444" }} /></div><b>{Math.round(v * 10) / 10}</b></div>
    ))}</div>
  );
}

export function ErrorLine({ rows, xLabel, yLabel, color = "var(--ac)", height = 130, fmt = (v: number) => String(Math.round(v * 10) / 10) }: { rows: { x: number; y: number; lo?: number; hi?: number }[]; xLabel: string; yLabel: string; color?: string; height?: number; fmt?: (v: number) => string }) {
  const W = 420, pad = 34; if (!rows.length) return null;
  const xs = rows.map((r) => r.x), x0 = Math.min(...xs), x1 = Math.max(...xs) || 1, top = Math.max(1e-9, ...rows.map((r) => r.hi ?? r.y));
  const X = (x: number) => pad + ((x - x0) / Math.max(1e-9, x1 - x0)) * (W - pad * 1.5), Y = (y: number) => height - (y / top) * (height - 14) + 6;
  return (
    <svg viewBox={`0 0 ${W} ${height + 34}`} style={{ width: "100%" }}>
      <line x1={pad} x2={W - 10} y1={height + 6} y2={height + 6} stroke="var(--bd)" /><line x1={pad} x2={pad} y1={6} y2={height + 6} stroke="var(--bd)" />
      <polyline fill="none" stroke={color} strokeWidth={2} points={rows.map((r) => `${X(r.x)},${Y(r.y)}`).join(" ")} />
      {rows.map((r, i) => (<g key={i}>
        {r.lo !== undefined && r.hi !== undefined && <line x1={X(r.x)} x2={X(r.x)} y1={Y(r.lo)} y2={Y(r.hi)} stroke={color} strokeWidth={2} opacity={0.5} />}
        <circle cx={X(r.x)} cy={Y(r.y)} r={3.5} fill={color}><title>{xLabel} {r.x}: {fmt(r.y)}</title></circle>
        <text x={X(r.x)} y={height + 20} fontSize={9} textAnchor="middle" fill="var(--mu)">{r.x}</text>
        <text x={X(r.x)} y={Y(r.y) - 7} fontSize={8} textAnchor="middle" fill="var(--fg)">{fmt(r.y)}</text></g>))}
      <text x={W / 2} y={height + 32} fontSize={9} textAnchor="middle" fill="var(--mu)">{xLabel}</text><text x={4} y={10} fontSize={9} fill="var(--mu)">{yLabel}</text>
    </svg>
  );
}

export function Histogram({ values, bins = 10, color = "#2563eb", height = 90 }: { values: number[]; bins?: number; color?: string; height?: number }) {
  if (!values.length) return null; const W = 420, pad = 20, lo = Math.min(...values), hi = Math.max(...values), span = Math.max(1e-9, hi - lo), cnt = new Array(bins).fill(0);
  values.forEach((v) => (cnt[Math.min(bins - 1, Math.floor(((v - lo) / span) * bins))]++)); const mx = Math.max(...cnt), bw = (W - pad * 2) / bins;
  return (
    <svg viewBox={`0 0 ${W} ${height + 24}`} style={{ width: "100%" }}>
      {cnt.map((c, i) => <rect key={i} x={pad + i * bw + 1} y={height - (c / mx) * (height - 10) + 4} width={bw - 2} height={(c / mx) * (height - 10)} fill={color} rx={2}><title>{c} runs</title></rect>)}
      <line x1={pad} x2={W - pad} y1={height + 4} y2={height + 4} stroke="var(--bd)" />
      <text x={pad} y={height + 18} fontSize={9} fill="var(--mu)">{Math.round(lo)}</text><text x={W - pad} y={height + 18} fontSize={9} textAnchor="end" fill="var(--mu)">{Math.round(hi)}</text><text x={W / 2} y={height + 18} fontSize={9} textAnchor="middle" fill="var(--mu)">cost</text>
    </svg>
  );
}

export function StackedBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const tot = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <div>
      <div style={{ display: "flex", height: 16, borderRadius: 8, overflow: "hidden", border: "1px solid var(--bd)" }}>{parts.filter((p) => p.value > 0).map((p) => <div key={p.label} title={`${p.label}: ${p.value}`} style={{ width: `${(p.value / tot) * 100}%`, background: p.color }} />)}</div>
      <div className="legend">{parts.filter((p) => p.value > 0).map((p) => <span key={p.label}><i style={{ background: p.color }} />{p.label} {Math.round((p.value / tot) * 100)}%</span>)}</div>
    </div>
  );
}
