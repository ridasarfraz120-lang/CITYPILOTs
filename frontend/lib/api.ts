/** Set NEXT_PUBLIC_API_BASE (e.g. https://my-api.up.railway.app) when the UI and the API are on different hosts (Vercel + Railway). Empty = same origin. */
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE || "").replace(/\/$/, "");
import { currentBase, ensureBackend, failoverToCloud } from "./backend";
/** the server in use right now: this PC if one is running, else the cloud (see lib/backend.ts) */
export const apiUrl = (path: string) => `${currentBase()}${path}`;

import { netFetch, NetError, clearNetCache, type NetOpts } from "./net";
export { NetError };

/** GET when body is undefined, POST otherwise. Goes through lib/net.ts: time limit, retries, cache, saved answer if the network fails. */
export async function api(path: string, body?: any, opts?: NetOpts) {
  await ensureBackend();
  try { return await netFetch(apiUrl(path), path, body, opts); }
  catch (e: any) {
    // the server on this PC went away: use the cloud server and try once more
    if (e instanceof NetError && (e.kind === "network" || e.kind === "timeout") && failoverToCloud()) return netFetch(apiUrl(path), path, body, opts);
    throw e;
  }
}
/** Any method with headers; returns {ok, status, data} instead of throwing on an HTTP error (used by the Group dialog). Never retried or cached. */
export async function apiCall(method: string, path: string, body?: any, headers: Record<string, string> = {}) {
  await ensureBackend();
  if (method !== "GET") clearNetCache();                      // names / city may have changed
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 30_000);
  try {
    const r = await fetch(apiUrl(path), { method, headers: { "Content-Type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
    let data: any = null; try { data = await r.json(); } catch {}
    return { ok: r.ok, status: r.status, data };
  } catch (e: any) {
    throw new NetError(e?.name === "AbortError" ? "timeout" : "network", e?.name === "AbortError" ? "The server is slow to answer (weak connection). Try again." : "Could not reach the server. Check your connection and try again.", undefined, true);
  } finally { clearTimeout(timer); }
}
export const TWISTS = ["fuel", "wind_drift", "rush_hour", "traffic"];      // assigned: fuel + wind drift (official instance) | rush hour = optional switch | traffic = our own third twist
export const TWIST_INFO: Record<string, string> = {
  fuel: "Twist 1 - fuel limit with charging stations: the state gains 'fuel left', a move with no fuel is not allowed",
  wind_drift: "Twist 2 - wind drift: a headwind move costs more time (cost changes) and after each move the wind may push the truck one extra cell downwind (transition model changes), so the plan is wrong and the agent replans",
  rush_hour: "Optional - rush hour: road cost is higher in the first ticks of every period (state gains the time tick, cost changes)",
  traffic: "Twist 3 (our own) - traffic congestion: extra cost on busy cells (cost function changes)",
};
export const ALGS = ["astar", "ucs", "greedy", "bfs", "ids", "dls", "dfs"];
export const HEURS = ["ours", "mst_with_agent", "farthest_stop", "nearest_stop", "inadmissible_x3"];
export const STYLE_TO_CODE: Record<number, number> = { 0: 0, 1: 0, 2: 1, 3: 1, 4: 2, 5: 3, 6: 3, 7: 4 };
export const TERRAIN_LABEL: Record<number, string> = { 0: "Road", 1: "Bridge", 2: "Grass", 3: "Sand", 4: "Mud", 5: "Water", 6: "House", 7: "Ford" };
