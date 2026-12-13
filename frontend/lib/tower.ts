export const VCOL = ["#2f7bd9", "#d9822b", "#7a4fd1", "#1f9d6b", "#c8467e", "#5a6b7a"];
export const CLS_COL: Record<string, string> = { none: "#8b95a1", fragile: "#d9822b", cold_chain: "#2f7bd9", hazmat: "#c0392b" };
export const CLS_LABEL: Record<string, string> = { none: "standard", fragile: "fragile", cold_chain: "cold chain", hazmat: "hazmat" };
export const TERRAIN_COL = ["#aab1b9", "#d6e6bf", "#d3c1a5", "#94a8bd", "#d4e8f4"];       // road, grass, mud, blocked, ford
import { useEffect, useState } from "react";
declare global { interface Window { CityMap: any } }
/** Loads the same map renderer the main page uses (public/citymap.js) once, and tells us when it is ready. */
export function useCityMap() {
  const [ok, setOk] = useState(typeof window !== "undefined" && !!window.CityMap);
  useEffect(() => {
    if (window.CityMap) { setOk(true); return; }
    let el = document.querySelector("script[data-citymap]") as HTMLScriptElement | null;
    if (!el) { el = document.createElement("script"); el.src = "/citymap.js"; el.async = true; el.dataset.citymap = "1"; document.head.appendChild(el); }
    const on = () => setOk(true); el.addEventListener("load", on); if (window.CityMap) on();
    return () => el!.removeEventListener("load", on);
  }, []);
  return ok;
}
/** Builds the CityMap grid from /api/instance exactly like the main map page does. */
export function buildCityGrid(d: any) {
  const N = d.rows, n = N * N, cost = new Float32Array(n), T = new Uint8Array(n), Z = new Uint8Array(n), RC = new Uint8Array(n), code = new Uint8Array(n), extra = new Float32Array(n);
  for (let i = 0; i < n; i++) { const r = (i / N) | 0, c = i % N, cd = d.terrain[r][c]; T[i] = d.style[r][c]; Z[i] = d.zone[r]?.[c] ?? 0; RC[i] = d.road_class[r]?.[c] ?? 0; code[i] = cd; cost[i] = d.blocked_codes.includes(cd) || d.costs[cd] === undefined ? Infinity : d.costs[cd]; }
  const C = window.CityMap.COST, k = d.costs; if (k[0] !== undefined) { C[0] = C[1] = k[0]; } if (k[1] !== undefined) { C[2] = C[3] = k[1]; } if (k[2] !== undefined) C[4] = k[2]; if (k[4] !== undefined) C[7] = k[4];
  const ix = (p: number[]) => p[0] * N + p[1], stops = d.stops.map(ix), stopAt = new Int8Array(n).fill(-1); stops.forEach((s: number, j: number) => (stopAt[s] = j));
  const G: any = { N, T, Z, RC, cost, code, extra, blk: 5, seed: "tower" + d.name + N, start: ix(d.start), stops, stopAt, _level: 0.3 };
  G.baseCost = Float32Array.from(cost); G.traffic = Float32Array.from(extra);
  return G;
}
export const pct = (x: number, d = 0) => `${(100 * x).toFixed(d)}%`;
export const ci = (m: number[], f: (x: number) => string = (x) => x.toFixed(1)) => `${f(m[0])}  [${f(m[1])}, ${f(m[2])}]`;
export const zoneIndex = (r: number, c: number, rows: number, cols: number) => Math.min(2, Math.floor((r * 3) / rows)) * 3 + Math.min(2, Math.floor((c * 3) / cols));
export function riskColor(p: number, a = 0.42) {            // green -> amber -> red
  const t = Math.max(0, Math.min(1, (p - 0.15) / 0.5)); const r = Math.round(60 + 195 * t), g = Math.round(170 - 90 * t), b = Math.round(80 - 40 * t);
  return `rgba(${r},${g},${b},${a})`;
}
