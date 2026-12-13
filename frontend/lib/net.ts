/** lib/net.ts - the network layer: timeouts, retries, caching, and a live picture of how good the connection is.
 *
 *  What it does for a weak connection:
 *   - every request has a time limit (a hung request is cut and reported, not left spinning forever)
 *   - safe requests are retried with growing pauses (GET and the planning calls that give the same answer every time)
 *   - answers are cached: a repeat of the same call returns at once, and if the network fails the last saved answer is
 *     shown instead of an error ("stale if error"); saved answers survive a page reload (localStorage)
 *   - identical calls that are already in flight share one request
 *   - the connection quality is measured (latency) so the header can say Online / Slow / Waking / Offline
 *   - "Lite mode" (automatic on 2G or when the phone's data saver is on) turns off animations and background prefetching
 */
import { useSyncExternalStore } from "react";

export type NetLevel = "good" | "slow" | "waking" | "offline";
export type NetState = { online: boolean; level: NetLevel; latency: number | null; lite: boolean; stale: number | null; pending: number; lastError: string | null; cached: number };
export class NetError extends Error {
  kind: "offline" | "timeout" | "server" | "http" | "network"; status?: number; retryable: boolean;
  constructor(kind: NetError["kind"], message: string, status?: number, retryable = false) { super(message); this.kind = kind; this.status = status; this.retryable = retryable; }
}

/* ------------------------------------------------------------------ settings */
export const config = { timeoutMs: 25_000, heavyTimeoutMs: 300_000, retries: 2, backoffMs: 700, persist: true, maxEntryBytes: 300_000, maxEntries: 40, staleMaxAgeMs: 7 * 86_400_000 };
export function configureNet(c: Partial<typeof config>) { Object.assign(config, c); }

/** how long a saved answer counts as fresh, per path (ms). Not listed = 30 s. 0 = never cached. */
const TTL: [RegExp, number][] = [
  [/^\/api\/(health|ping|jobs\/|tower\/compare\/status)/, 0],
  [/^\/api\/(requests|llm\/providers|agent\/tools|results|tower\/dispatch\/requests|tower\/risk\/model)/, 10 * 60_000],
  [/^\/api\/tower\/(overview|csp\/compare|rival\/report)/, 5 * 60_000],
];
const ttlFor = (path: string) => { for (const [re, t] of TTL) if (re.test(path)) return t; return 30_000; };
/** planning calls that return the same answer for the same input: safe to retry and to cache for the session */
const IDEMPOTENT = /^\/api\/(plan|compare|heuristics|heuristic_field|tower\/risk\/query|tower\/csp\/solve)$/;
/** calls that can legitimately run for minutes (Monte Carlo, tuning, batch LLM tests, the 20-day comparison) */
const HEAVY = /^\/api\/(montecarlo|memory_lab|scenarios|game\/(tune|sweep|play)|tower\/(compare\/start|dispatch\/suite|rival\/report)|llm\/|jobs\/)/;
/** after these the saved answers may be wrong (a new city, new names, new settings) */
const INVALIDATES = /^\/api\/(instance|group)|settings|reset/;

/* ------------------------------------------------------------------ state store */
let state: NetState = { online: true, level: "good", latency: null, lite: false, stale: null, pending: 0, lastError: null, cached: 0 };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
function set(p: Partial<NetState>) { state = { ...state, ...p }; emit(); }
export const getNet = () => state;
export function useNet(): NetState { return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => state); }

let ewma: number | null = null, everOk = false, lastTrouble = 0, wakeTimer: any = null;
function level(): NetLevel {
  if (!state.online) return "offline";
  if (state.pending > 0 && !everOk && state.latency === null) return "waking";
  if (Date.now() - lastTrouble < 30_000 || (ewma !== null && ewma > 2500)) return "slow";
  return "good";
}
function note(ms: number, ok: boolean) {
  if (ok) { everOk = true; ewma = ewma === null ? ms : ewma * 0.6 + ms * 0.4; } else lastTrouble = Date.now();
  set({ latency: ewma === null ? null : Math.round(ewma), level: level() });
}
function begin() { set({ pending: state.pending + 1 }); if (!everOk && !wakeTimer) wakeTimer = setTimeout(() => { wakeTimer = null; if (state.pending > 0 && !everOk) set({ level: "waking" }); }, 4000); }
function end() { set({ pending: Math.max(0, state.pending - 1) }); set({ level: level() }); }

/* ------------------------------------------------------------------ cache */
type Entry = { t: number; data: any };
const mem = new Map<string, Entry>();                 // GET answers (also saved to localStorage)
const postMem = new Map<string, Entry>();             // idempotent POST answers (this session only)
const inflight = new Map<string, Promise<any>>();
const LS = "cp-net:v1:";
const lsOk = () => { try { return config.persist && typeof localStorage !== "undefined"; } catch { return false; } };
function lsGet(key: string): Entry | null { if (!lsOk()) return null; try { const s = localStorage.getItem(LS + key); return s ? (JSON.parse(s) as Entry) : null; } catch { return null; } }
function lsSet(key: string, e: Entry) {
  if (!lsOk()) return;
  try {
    const s = JSON.stringify(e); if (s.length > config.maxEntryBytes) return;
    localStorage.setItem(LS + key, s);
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(LS));
    if (keys.length > config.maxEntries) {                       // drop the oldest
      keys.map((k) => ({ k, t: (() => { try { return JSON.parse(localStorage.getItem(k) || "{}").t || 0; } catch { return 0; } })() })).sort((a, b) => a.t - b.t).slice(0, keys.length - config.maxEntries).forEach((x) => localStorage.removeItem(x.k));
    }
  } catch { /* storage full or blocked: the in-memory cache still works */ }
}
export function clearNetCache() {
  mem.clear(); postMem.clear(); set({ stale: null, cached: 0 });
  if (lsOk()) { try { Object.keys(localStorage).filter((k) => k.startsWith(LS)).forEach((k) => localStorage.removeItem(k)); } catch {} }
}
const refreshCount = () => set({ cached: mem.size + postMem.size });

/* ------------------------------------------------------------------ one attempt */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitOnline(maxMs: number) {
  if (typeof navigator === "undefined" || navigator.onLine !== false) return;
  await new Promise<void>((res) => { const t = setTimeout(res, maxMs); window.addEventListener("online", () => { clearTimeout(t); res(); }, { once: true }); });
}
async function attempt(url: string, init: RequestInit | undefined, timeoutMs: number, path: string): Promise<any> {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeoutMs); const t0 = Date.now();
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal });
    note(Date.now() - t0, true);
    if (!r.ok) {
      if (r.status >= 500) throw new NetError("server", `${path} → ${r.status}. The server had a problem; try again in a moment.`, r.status, true);
      throw new NetError("http", `${path} → ${r.status}`, r.status, false);
    }
    return await r.json();
  } catch (e: any) {
    if (e instanceof NetError) throw e;
    note(Date.now() - t0, false);
    if (e?.name === "AbortError") throw new NetError("timeout", `The server is slow to answer (weak connection). Waited ${Math.round(timeoutMs / 1000)} s. Try again.`, undefined, true);
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new NetError("offline", "You are offline. Check your connection and try again.", undefined, true);
    throw new NetError("network", "Could not reach the server. Check your connection and try again.", undefined, true);
  } finally { clearTimeout(timer); }
}

export type NetOpts = { timeoutMs?: number; retries?: number; cache?: boolean; ttlMs?: number };
/** the one entry point: GET when body is undefined, POST otherwise */
export async function netFetch(url: string, path: string, body?: any, opts: NetOpts = {}): Promise<any> {
  const isGet = body === undefined;
  const idem = !isGet && IDEMPOTENT.test(path);
  const useCache = opts.cache !== false && (isGet || idem);
  const key = isGet ? path : path + "|" + JSON.stringify(body);
  const ttl = opts.ttlMs ?? (isGet ? ttlFor(path) : 10 * 60_000);
  const store = isGet ? mem : postMem;

  if (!isGet && !idem && INVALIDATES.test(path)) clearNetCache();       // changing the city or names makes saved answers wrong
  if (useCache && ttl > 0) {
    const hit = store.get(key) || (isGet ? lsGet(key) : null);
    if (hit && Date.now() - hit.t < ttl) { if (isGet && !store.has(key)) store.set(key, hit); return hit.data; }
  }
  if (useCache && inflight.has(key)) return inflight.get(key);

  const timeout = opts.timeoutMs ?? (HEAVY.test(path) ? config.heavyTimeoutMs : config.timeoutMs * (state.level === "slow" ? 1.6 : 1));
  const retries = isGet || idem ? (opts.retries ?? config.retries) : 0;      // a call that changes things is never repeated automatically
  const init: RequestInit | undefined = isGet ? undefined : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };

  const run = (async () => {
    begin();
    let last: any;
    try {
      for (let i = 0; i <= retries; i++) {
        try {
          if (i > 0) { set({ level: "slow" }); await waitOnline(20_000); await sleep(config.backoffMs * 2 ** (i - 1) + Math.random() * 200); }
          const data = await attempt(url, init, timeout, path);
          if (useCache && ttl > 0) { const e = { t: Date.now(), data }; store.set(key, e); if (isGet) lsSet(key, e); refreshCount(); }
          if (state.stale) set({ stale: null });
          return data;
        } catch (e: any) { last = e; if (!(e instanceof NetError) || !e.retryable) break; }
      }
      // all attempts failed: show the last saved answer instead of an error (GET only)
      if (isGet && ttlFor(path) > 0) {
        const old = mem.get(key) || lsGet(key);
        if (old && Date.now() - old.t < config.staleMaxAgeMs) { set({ stale: old.t, lastError: last?.message || null }); return old.data; }
      }
      set({ lastError: last?.message || "request failed" });
      throw last;
    } finally { end(); }
  })();
  if (useCache) { inflight.set(key, run); run.finally(() => inflight.delete(key)).catch(() => {}); }
  return run;
}

/* ------------------------------------------------------------------ browser signals, lite mode, warm-up */
const LITE_KEY = "cp-lite";
export function setLite(on: boolean | null) {     // null = automatic
  try { if (on === null) localStorage.removeItem(LITE_KEY); else localStorage.setItem(LITE_KEY, on ? "1" : "0"); } catch {}
  applyLite();
}
export function applyLite() {
  if (typeof document === "undefined") return;
  let forced: string | null = null; try { forced = localStorage.getItem(LITE_KEY); } catch {}
  const c: any = (navigator as any).connection;
  const auto = !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType || ""));
  const lite = forced === "1" ? true : forced === "0" ? false : auto;
  if (lite) document.documentElement.dataset.lite = "1"; else delete document.documentElement.dataset.lite;
  set({ lite });
}
export function startNetWatch() {
  if (typeof window === "undefined") return () => {};
  const on = () => { set({ online: true, level: level() }); ping(); }, off = () => set({ online: false, level: "offline" });
  window.addEventListener("online", on); window.addEventListener("offline", off);
  const c: any = (navigator as any).connection; c?.addEventListener?.("change", applyLite);
  set({ online: navigator.onLine !== false }); applyLite();
  return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); c?.removeEventListener?.("change", applyLite); };
}
let pingUrl = "/api/ping";
export function setPingBase(base: string) { pingUrl = base + "/api/ping"; }
/** a tiny request that measures latency (and wakes a sleeping server) */
export async function ping(): Promise<number | null> {
  const t0 = Date.now();
  try { await attempt(pingUrl, undefined, 12_000, "/api/ping"); return Date.now() - t0; } catch { return null; }
}
