"use client";
/** lib/backend.ts - which server does the website talk to?
 *
 *  1. The CityPilot server on THIS PC (http://127.0.0.1:8000), if it is running. Instant and works without internet.
 *  2. Otherwise the cloud server (Railway), set with NEXT_PUBLIC_API_BASE.
 *
 *  "auto" (default) checks the PC first with a 1.5 s test and falls back to the cloud. The person can force one of them in the
 *  connection panel. If the local server stops during use, the site switches to the cloud by itself.
 *  When the site runs on one host with its API (local development), nothing is probed: the relative /api path is used.
 */
import { useSyncExternalStore } from "react";
import { clearNetCache, setPingBase } from "./net";

export type Mode = "auto" | "local" | "cloud";
export type Where = "local" | "cloud" | "same";
export type BackendState = { where: Where; base: string; mode: Mode; localFound: boolean; checking: boolean; note: string | null };

export const CLOUD = (process.env.NEXT_PUBLIC_API_BASE || "").replace(/\/$/, "");
export const LOCAL = "http://127.0.0.1:8000";
const KEY = "cp-backend";
const enabled = () => CLOUD !== "";                                  // no cloud address = one host serves both, nothing to choose

let st: BackendState = { where: enabled() ? "cloud" : "same", base: CLOUD, mode: "auto", localFound: false, checking: false, note: null };
const subs = new Set<() => void>();
const set = (p: Partial<BackendState>) => { st = { ...st, ...p }; subs.forEach((f) => f()); };
export const getBackend = () => st;
export const currentBase = () => st.base;
export function useBackend(): BackendState { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => st, () => st); }

const readMode = (): Mode => { try { const m = localStorage.getItem(KEY); return m === "local" || m === "cloud" ? m : "auto"; } catch { return "auto"; } };

/** is a CityPilot server answering on this PC? */
export async function probeLocal(timeoutMs = 1500): Promise<boolean> {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try { const r = await fetch(LOCAL + "/api/ping", { signal: ctl.signal, cache: "no-store" }); if (!r.ok) return false; const j = await r.json(); return j?.app === "citypilot"; }
  catch { return false; } finally { clearTimeout(t); }
}
function use(where: Where, note: string | null = null) {
  const base = where === "local" ? LOCAL : CLOUD;
  if (st.where !== where) clearNetCache();                             // saved answers belong to the other server
  setPingBase(base);
  set({ where, base, note, checking: false });
  if (note) { const mine = note; setTimeout(() => { if (st.note === mine) set({ note: null }); }, 8000); }
}

let ready: Promise<void> | null = null;
/** resolves once the server choice is made; every API call waits for it (at most about 1.5 s, only on the first call) */
export function ensureBackend(): Promise<void> {
  if (!ready) ready = decide();
  return ready;
}
async function decide() {
  if (!enabled()) { set({ mode: "auto", where: "same", base: "" }); setPingBase(""); return; }
  const mode = readMode(); set({ mode, checking: true });
  if (mode === "cloud") { use("cloud"); return; }
  const ok = await probeLocal();
  set({ localFound: ok });
  if (ok) use("local", mode === "auto" ? "Using the server on this PC." : null);
  else use("cloud", mode === "local" ? "No server found on this PC. Using the cloud server." : null);
}
let watching = false;
/** while the local server is in use, check it every 15 s; two misses in a row switch to the cloud before the person hits an error */
function watchLocal() {
  if (watching || typeof window === "undefined") return; watching = true; let misses = 0;
  setInterval(async () => {
    if (st.where !== "local" || document.hidden) { misses = 0; return; }
    if (await probeLocal(2500)) misses = 0; else if (++misses >= 2) { misses = 0; failoverToCloud(); }
  }, 15_000);
}
export function startBackend() { watchLocal(); return ensureBackend(); }

/** the person chose a server in the panel */
export async function chooseMode(m: Mode) {
  try { if (m === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, m); } catch {}
  ready = null; clearNetCache(); await ensureBackend();
}
/** look again for a local server (used by "Check again" and when the page becomes visible) */
export async function recheckLocal() {
  if (!enabled()) return false;
  set({ checking: true }); const ok = await probeLocal(); set({ localFound: ok, checking: false }); return ok;
}
/** a call to the local server failed: move to the cloud so the person is not left with a dead server */
export function failoverToCloud(): boolean {
  if (st.where !== "local" || !CLOUD) return false;
  set({ localFound: false });
  use("cloud", "The server on this PC stopped. Switched to the cloud server.");
  return true;
}
export const dismissNote = () => set({ note: null });
