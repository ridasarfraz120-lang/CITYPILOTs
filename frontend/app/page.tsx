"use client";
import AppSwitch from "../components/ui/AppSwitch";
import Logo from "../components/ui/Logo";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNet } from "../lib/net";
import { api, ALGS, HEURS, TWISTS, TWIST_INFO, STYLE_TO_CODE, TERRAIN_LABEL } from "../lib/api";
import { LineChart, Gauge } from "../components/panels/charts";
import { PlanPanel, ComparePanel, DispatcherPanel, ResultsPanel } from "../components/panels/Panels";
import GameLab from "../components/panels/GameBoard";
import ErrorBoundary from "../components/ui/ErrorBoundary";
import AppearanceDialog from "../components/dialogs/Appearance";
import GroupDialog from "../components/dialogs/GroupDialog";
import { Appearance, DEFAULT_APPEARANCE, applyAppearance, mapFilterCss } from "../lib/themes";
import LLMSettings, { LLMCfg, MOCK } from "../components/dialogs/LLMSettings";
import Icon from "../components/ui/Icon";
import { loadLlm, saveLlm, llmReady } from "../lib/llmStore";
import { RoutePanel, DuelPanel, HeuristicPanel, MonteCarloPanel, HistoryPanel, InstancePanel, WorldPanel, ExperimentsPanel, VivaPanel } from "../components/panels/Labs";

declare global { interface Window { CityMap: any } }
const DEFAULTS = { alg: "astar", heur: "ours", tw: [] as string[], avoidMud: false, avoidFord: false, slip: 0.2, rival: "interceptor", speed: 5, night: false, heat: false, traffic: false, cars: true, explored: true, stations: true, zoom: 0 };
const PRESETS: Record<string, Partial<typeof DEFAULTS>> = {
  "Rush hour": { tw: ["rush_hour", "traffic"], traffic: true, rival: "none", slip: 0.1 }, "Fuel crunch": { tw: ["fuel"], stations: true, rival: "none", slip: 0.15 },
  "Wind drift": { tw: ["wind_drift"], rival: "none", slip: 0.12 }, "Official twists": { tw: ["fuel", "wind_drift", "traffic"], traffic: true, stations: true, rival: "interceptor", slip: 0.12 },
  "Slippery + chaser": { tw: [], slip: 0.4, rival: "chaser" }, "Interceptor": { tw: ["traffic"], rival: "interceptor", slip: 0.2 }, "Everything on": { tw: ["fuel", "wind_drift", "rush_hour", "traffic"], traffic: true, rival: "blocker", slip: 0.25 },
};
const TABS: [string, string][] = [["viva", "Viva mode"], ["plan", "Plan & search"], ["route", "Route & stops"], ["compare", "Compare"], ["duel", "Duel"], ["heur", "Heuristic lab"], ["mc", "Monte Carlo"], ["game", "Rival game"], ["llm", "LLM evaluation"], ["exp", "Experiments"], ["world", "World (Part A)"], ["history", "History"], ["inst", "Instance"], ["results", "Results"]];
const STAT_ICON: Record<string, string> = { "Cost so far": "cost", "Plan estimate": "route", Delivered: "box", Slips: "slip", Replans: "replan", Collisions: "warn" };
const HELP = [["Space / S", "run-pause / single step"], ["P · R", "plan · reset"], ["N · H · T", "night · heat-map · traffic overlay"], ["Hover", "cell terrain, cost, traffic, stop / station"], ["Brush", "paint terrain, or move the depot / a stop by clicking"],
  ["Replay bar", "scrub back through the finished run"], ["Duel", "race two algorithms over the same map"], ["Heuristic lab", "tightness, admissibility, h(cell) overlay"], ["Monte Carlo", "cost / replans vs slip with 95% CI"], ["Rival game", "edit evaluation weights, replay games, tune, slip sweep"], ["Dispatcher", "LangGraph trace, raw vs validated, batch evaluation"], ["Instance", "inspect, save / load scenarios, export JSON"]];

export default function Page() {
  const router = useRouter(); const [handoff, setHandoff] = useState<any>(null);
  const [ready, setReady] = useState(false); const [apiOk, setApiOk] = useState<boolean | null>(null); const net = useNet();
  const [ap, setAp] = useState<Appearance>({ ...DEFAULT_APPEARANCE }); const [apOpen, setApOpen] = useState(false); const [grOpen, setGrOpen] = useState(false); const [welcome, setWelcome] = useState(false); const [groupChecked, setGroupChecked] = useState(false); const [hero, setHero] = useState(true); const [inst, setInst] = useState<any>(null); const [tab, setTab] = useState("plan"); const [pending, setPending] = useState(""); const [autoText, setAutoText] = useState(""); const [llmMode, setLlmMode] = useState("mock"); const [llm, setLlm] = useState<LLMCfg>(MOCK); const [llmOpen, setLlmOpen] = useState(false); const [visitSlip, setVisitSlip] = useState<number | null>(null);
  const [S, setS] = useState({ ...DEFAULTS }); const upd = (k: string, v: any) => setS((p) => ({ ...p, [k]: v }));
  const [brush, setBrush] = useState(""); const [running, setRunning] = useState(false); const [busy, setBusy] = useState(""); const [toast, setToast] = useState("");
  const [gen, setGen] = useState({ size: 28, stops: 5, water: 20, density: 70, seed: "", names: "Asjid Siddique, Ibrahim Masood", ids: "511847, 511880" });
  const [stats, setStats] = useState<any>({}); const [hud, setHud] = useState<any>(null); const [series, setSeries] = useState<number[]>([]); const [marks, setMarks] = useState<any[]>([]); const [log, setLog] = useState<string[]>([]);
  const [plan, setPlan] = useState<any>(null); const [exploreK, setExploreK] = useState(0); const [cmp, setCmp] = useState<any>(null); const [reqs, setReqs] = useState<any[]>([]); const [results, setResults] = useState<any>(null);
  const [hover, setHover] = useState<any>(null); const [ghostLabel, setGhostLabel] = useState(""); const [order, setOrder] = useState<number[]>([]); const [enforce, setEnforce] = useState(false);
  const [history, setHistory] = useState<any[]>([]); const [field, setFieldState] = useState<any>(null); const [replay, setReplay] = useState<number | null>(null);
  const [fitW, setFitW] = useState(0); const genTouched = useRef(false); const genSeq = useRef(0); const [side, setSide] = useState(true); const [help, setHelp] = useState(false); const [simTick, setSimTick] = useState(0);

  const cv = useRef<HTMLCanvasElement>(null); const stage = useRef<HTMLDivElement>(null); const stampRef = useRef(""); const brushRef = useRef(""); const dragging = useRef(false); const fn = useRef<any>({}); const saved = useRef<any>(null);
  const R = useRef<any>({ G: null, bg: null, cs: 12, sim: null, set: DEFAULTS, running: false, last: 0, fuel: 0, cap: 0, tick: 0, ghost: null, exploredAll: [], exploredSet: null, stations: new Set(), tw: {}, field: null, visits: null, replay: null, runNo: 0, order: [], enforce: false });
  R.current.set = S; R.current.replay = replay; R.current.order = order; R.current.enforce = enforce; brushRef.current = brush; stampRef.current = inst?.stamp || "";

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2600); };
  const idx = (p: number[]) => p[0] * R.current.G.N + p[1];

  // ---------------------------------------------------------------- map
  const buildMap = useCallback((d: any) => {
    const N = d.rows, n = N * N, r = R.current;
    const cost = new Float32Array(n), T = new Uint8Array(n), Z = new Uint8Array(n), RC = new Uint8Array(n), code = new Uint8Array(n), extra = new Float32Array(n); const ex = d.twists?.traffic?.extra_cost;
    for (let i = 0; i < n; i++) {
      const rr = (i / N) | 0, c = i % N, cd = d.terrain[rr][c];
      T[i] = d.style[rr][c]; Z[i] = d.zone[rr]?.[c] ?? 0; RC[i] = d.road_class[rr]?.[c] ?? 0; code[i] = cd; extra[i] = ex ? ex[rr][c] || 0 : 0;
      cost[i] = d.blocked_codes.includes(cd) || d.costs[cd] === undefined ? Infinity : d.costs[cd];
    }
    if (window.CityMap) { const C = window.CityMap.COST, k = d.costs; if (k[0] !== undefined) { C[0] = C[1] = k[0]; } if (k[1] !== undefined) { C[2] = C[3] = k[1]; } if (k[2] !== undefined) C[4] = k[2]; if (k[4] !== undefined) C[7] = k[4]; }     // painting uses THIS instance's cost table (incl. ford)
    const ix = (p: number[]) => p[0] * N + p[1], stops = d.stops.map(ix), stopAt = new Int8Array(n).fill(-1); stops.forEach((s: number, j: number) => (stopAt[s] = j));
    const G: any = { N, T, Z, RC, cost, code, extra, blk: 5, seed: "ui" + d.name + N, start: ix(d.start), stops, stopAt, _level: 0.4 };
    G.baseCost = Float32Array.from(cost); G.traffic = Float32Array.from(extra, (v) => Math.min(1, v / 3));
    r.G = G; r.tw = d.twists || {}; r.cap = d.twists?.fuel?.capacity || 0; r.stations = new Set((d.twists?.fuel?.stations || []).map(ix)); r.field = null; r.visits = null; setVisitSlip(null); setFieldState(null); setReplay(null);
    rebuildBg(); resetSim();
  }, []);
  function rebuildBg() {
    const r = R.current, G = r.G; if (!G) return; const cs = r.set.zoom > 0 ? r.set.zoom : Math.max(8, Math.min(56, Math.floor((r.fitW || 880) / G.N))); r.cs = cs;
    if (cv.current) { cv.current.width = G.N * cs; cv.current.height = G.N * cs + 40; }
    r.bg = window.CityMap.renderBase(G, cs, { night: r.set.night });
  }
  const loadInstance = useCallback(async (keep = false) => {
    try { const d = await api("/api/instance"); setApiOk(true); setInst(d); if (!keep) { upd("rival", d.rival_type); upd("slip", d.slip); } buildMap(d); setPlan(null); }
    catch (e) { setApiOk(false); }
  }, [buildMap]);
  useEffect(() => {
    if (!ready) return; let keep = false;
    try { const t = JSON.parse(localStorage.getItem("oel-appearance2") || "null"); if (t) setAp({ ...DEFAULT_APPEARANCE, ...t }); if (localStorage.getItem("oel-hero") === "off") setHero(false); const u = JSON.parse(localStorage.getItem("oel-ui") || "null"); if (u) { saved.current = u; keep = true; setS((p) => ({ ...p, ...u.S })); if (u.gen) setGen(u.gen.names === "Asjid Siddique" && (u.gen.ids === "511847" || u.gen.ids === "511847, 511245") ? { ...u.gen, names: "Asjid Siddique, Ibrahim Masood", ids: "511847, 511880" } : u.gen); if (u.order) setOrder(u.order); if (u.enforce) setEnforce(u.enforce); } setLlm(loadLlm()); } catch {}
    try {
      let pj: string | null = null, mode = "plan"; const hs = sessionStorage.getItem("oel-handoff");
      if (hs) { sessionStorage.removeItem("oel-handoff"); const h = JSON.parse(hs); pj = JSON.stringify(h.args); mode = h.mode; }
      else { const q = new URLSearchParams(window.location.search); pj = q.get("plan"); mode = q.get("mode") === "run" ? "run" : "plan"; }
      if (pj) { applyLlmPlan(JSON.parse(pj)); setHandoff({ mode }); if (window.location.search) window.history.replaceState(null, "", "/"); }
    } catch {}
    loadInstance(keep); api("/api/requests").then(setReqs).catch(() => {}); api("/api/health").then((h) => setLlmMode(h.llm || "mock")).catch(() => {}); api("/api/group").then((g) => { let skip = false; try { skip = !!sessionStorage.getItem("oel-group-skip"); } catch {} if (!g.configured && !skip && process.env.NODE_ENV !== "test") { setWelcome(true); setGrOpen(true); } setGroupChecked(true); }).catch(() => setGroupChecked(true));
  }, [ready, loadInstance]);
  useEffect(() => { applyAppearance(ap); try { localStorage.setItem("oel-appearance2", JSON.stringify(ap)); } catch {} if (ap.theme !== "auto" || typeof matchMedia === "undefined") return; const m = matchMedia("(prefers-color-scheme: dark)"), f = () => applyAppearance(ap); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, [ap]);
  useEffect(() => { if (!ready) return; try { localStorage.setItem("oel-ui", JSON.stringify({ S, gen, order, enforce })); } catch {} }, [S, gen, order, enforce, ready]);
  useEffect(() => { if (ready && groupChecked && !grOpen && !llmReady(llm) && !handoff && process.env.NODE_ENV !== "test") setLlmOpen(true); }, [ready, groupChecked, grOpen, llm.provider, llm.api_key]);
  useEffect(() => { if (ready && llm !== MOCK) saveLlm(llm); }, [llm, ready]);
  useEffect(() => { rebuildBg(); }, [S.night, S.zoom, fitW]);
  useEffect(() => {          // keep the map filling its area when the window or browser zoom changes
    const el = stage.current; if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { const w = Math.floor(el.clientWidth); if (w > 0) { R.current.fitW = w; setFitW((p) => (Math.abs(p - w) > 6 ? w : p)); } });
    ro.observe(el); return () => ro.disconnect();
  }, [ready]);
  useEffect(() => { resetSim(); }, [JSON.stringify(S.tw), S.avoidMud, S.avoidFord]);
  useEffect(() => { const s = R.current.sim; if (s) { s.path = []; s.pi = 0; } }, [S.alg, S.heur, enforce, JSON.stringify(order)]);
  useEffect(() => { R.current.exploredAll = plan?.explored || []; }, [plan]);
  useEffect(() => { const r = R.current; r.exploredSet = exploreK > 0 ? new Set(r.exploredAll.slice(0, exploreK)) : null; }, [exploreK, plan]);
  const setField = (f: any) => { R.current.field = f; setFieldState(f); };
  const setVisits = (counts: number[] | null, slip: number) => { R.current.visits = counts ? { counts, max: Math.max(1, ...counts) } : null; setVisitSlip(counts ? slip : null); if (counts) say(`Heat shows where the agent travelled over the runs at slip ${slip}`); };

  // ---------------------------------------------------------------- simulation
  const body = (extra: any = {}) => { const s = R.current.set; return { algorithm: s.alg, heuristic: s.heur, twists: s.tw, avoid_terrain: [...(s.avoidMud ? ["mud"] : []), ...(s.avoidFord ? ["ford"] : [])], order: R.current.enforce ? R.current.order : [], ...extra }; };
  const sidx = (c: number) => { const N = R.current.G.N; return [(c / N) | 0, c % N]; };
  function event(s: any, msg: string, mark?: string) { s.log.unshift(`[${s.t}] ${msg}`); if (mark) s.marks.push({ i: s.series.length - 1, c: mark }); }
  async function doPlan(fromSim = false, blocked: number[] = [], explore = true) {
    const r = R.current, s = r.sim, set = r.set; const extra: any = { explore };
    if (fromSim) { extra.start = sidx(s.pos); extra.delivered = [...s.delivered].map(sidx); if (set.tw.includes("fuel")) extra.fuel = Math.max(0, Math.floor(r.fuel)); if (set.tw.includes("rush_hour")) extra.tick = r.tick; } else setBusy("planning");
    if (blocked.length) extra.extra_blocked = blocked.map(sidx);
    try {
      const p = await api("/api/plan", body(extra)); setPlan(p); if (explore) setExploreK(0);
      s.path = (p.cells || []).slice(1).map(idx); s.pi = 0; s.found = p.found; s.nodes += p.nodes_expanded || 0; r.ghost = null; setGhostLabel(""); if (s.estimate === undefined && p.found) s.estimate = p.cost;
      if (fromSim) { s.replans++; event(s, `replan ${set.alg.toUpperCase()} → ${p.found ? `${p.moves} moves, cost ${p.cost}` : "NO ROUTE"}`, "#a855f7"); } else event(s, `plan ${set.alg.toUpperCase()}: cost ${p.cost}, ${p.nodes_expanded} nodes, ${p.runtime_ms} ms`);
      if (!p.found) say("No feasible route under these constraints (check fuel / avoid-mud / order)"); refreshStats(); return p;
    } catch { say("planning failed – is the API running?"); s.found = false; refreshStats(); } finally { if (!fromSim) setBusy(""); }
  }
  function farCell(G: any) { let b = G.start, bd = -1; for (let i = 0; i < G.N * G.N; i += 3) { if (G.cost[i] === Infinity) continue; const d = Math.abs((i % G.N) - (G.start % G.N)) + Math.abs(((i / G.N) | 0) - ((G.start / G.N) | 0)); if (d > bd) { bd = d; b = i; } } return b; }
  function resetSim() {
    const r = R.current, G = r.G; if (!G) return; r.running = false; setRunning(false); r.fuel = r.set.tw.includes("fuel") ? r.cap : 0; r.tick = 0; setReplay(null);
    r.sim = { pos: G.start, prev: G.start, tl: performance.now(), path: [], pi: 0, delivered: new Set(), cost: 0, slips: 0, replans: 0, hits: 0, trail: [G.start], rival: farCell(G), t: 0, nodes: 0, done: false, found: true, busy: false, fail: "", series: [0], marks: [], log: [], estimate: undefined, recorded: false };
    refreshStats();
  }
  function refreshStats() {
    const r = R.current, s = r.sim; if (!s) return; const k = r.G.stops.length;
    setStats({ "Cost so far": s.cost, "Plan estimate": s.estimate ?? "–", Delivered: `${s.delivered.size}/${k}`, Slips: s.slips, ...(r.set.tw.includes("wind_drift") ? { Drifts: s.drifts || 0 } : {}), Replans: s.replans, Collisions: s.hits, "Nodes (all plans)": s.nodes, Status: s.fail ? s.fail : s.done ? "Done ✔ " : !s.found ? "No route" : r.running ? "Running" : "Ready" });
    setSeries([...s.series]); setMarks([...s.marks]); setLog(s.log.slice(0, 80)); setSimTick((x) => x + 1);
    const tw = r.set.tw, per = r.tw?.rush_hour?.period || 12, len = r.tw?.rush_hour?.rush_length || 4;
    setHud({ wind: tw.includes("wind_drift") ? { dir: r.tw?.wind_drift?.direction || "UP", arrow: ({ UP: "↑", DOWN: "↓", LEFT: "←", RIGHT: "→" } as any)[r.tw?.wind_drift?.direction || "UP"], extra: r.tw?.wind_drift?.headwind_extra ?? 1, p: r.tw?.wind_drift?.drift_prob ?? 0.15 } : null, fuel: tw.includes("fuel") ? { v: r.fuel, max: r.cap } : null, rush: tw.includes("rush_hour") ? { tick: r.tick, per, rush: r.tick < len } : null });
    if ((s.done || s.fail) && !s.recorded) { s.recorded = true; r.runNo++; const set = r.set; setHistory((h) => [{ run: r.runNo, algorithm: set.alg, heuristic: set.heur, twists: set.tw.join("+"), rival: set.rival, slip: set.slip, cost: s.cost, plan_estimate: s.estimate, slips: s.slips, replans: s.replans, collisions: s.hits, status: s.fail || "Done ✔ " }, ...h].slice(0, 40)); }
  }
  const WIND: Record<string, [number, number]> = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] };       // [dx, dy] the wind BLOWS towards
  function isHeadwind(from: number, to: number) {            // moving against the wind (wind drift twist)
    const r = R.current, N = r.G.N, w = WIND[r.tw?.wind_drift?.direction || "UP"], dx = (to % N) - (from % N), dy = ((to / N) | 0) - ((from / N) | 0);
    return dx === -w[0] && dy === -w[1] && (dx !== 0 || dy !== 0);
  }
  function stepCost(from: number, to: number) {
    const r = R.current, G = r.G, tw = r.set.tw;
    let c = G.baseCost[to] + (tw.includes("traffic") ? G.extra[to] : 0) + (tw.includes("wind_drift") && isHeadwind(from, to) ? (r.tw?.wind_drift?.headwind_extra ?? 1) : 0);
    if (tw.includes("rush_hour") && G.code[from] === 0 && r.tick < (r.tw?.rush_hour?.rush_length || 4)) c = Math.ceil(c * (r.tw?.rush_hour?.road_multiplier || 2));
    return c;
  }
  function distField(t: number) { const G = R.current.G, d = new Int32Array(G.N * G.N).fill(-1), q = [t]; d[t] = 0; let h = 0; while (h < q.length) { const c = q[h++]; for (const n of window.CityMap.neighbors(G, c)) if (d[n] < 0) { d[n] = d[c] + 1; q.push(n); } } return d; }
  async function tick() {
    const r = R.current, s = r.sim, G = r.G, set = r.set; if (!s || s.done || s.busy || !s.found) return; s.busy = true; s.t++;
    try {
      const rt = set.rival, N = G.N, left = G.stops.filter((x: number) => !s.delivered.has(x));
      if (rt !== "none" && s.t % 2 === 0 && left.length) {
        const ahead = (k: number) => s.path[Math.min(s.pi + k, s.path.length - 1)] ?? s.pos;        // a cell k steps ahead on the truck's plan
        const tg = rt === "chaser" ? s.pos : rt === "blocker" ? ahead(2) : ahead(6);                  // chaser: the truck | blocker: just ahead | interceptor: far ahead on the route
        const d = distField(tg); let b = s.rival, bv = d[s.rival] < 0 ? 1e9 : d[s.rival];
        for (const nn of window.CityMap.neighbors(G, s.rival)) if (d[nn] >= 0 && d[nn] < bv) { bv = d[nn]; b = nn; }
        s.rival = b;
      }
      if (s.pi >= s.path.length) { if (s.delivered.size >= G.stops.length) { s.done = true; return; } await doPlan(true, [], false); return; }
      let nx = s.path[s.pi]; const x = s.pos % N, y = (s.pos / N) | 0, dx = (nx % N) - x, dy = ((nx / N) | 0) - y;
      if ((rt === "blocker" || rt === "interceptor") && nx === s.rival) { event(s, "rival blocks the road – replanning around it", "#f59e0b"); await doPlan(true, [s.rival], false); return; }
      const allowed = (cell: number) => G.cost[cell] !== Infinity;
      let slipped = false;
      if (Math.random() < set.slip) {
        const o = [[dy, dx], [-dy, -dx]].map(([a, b]) => [x + a, y + b, a, b]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && allowed(b * N + a)); if (o.length) { const [a, b] = o[(Math.random() * o.length) | 0]; nx = b * N + a; slipped = true; }
      }
      const from = s.pos; s.prev = from; s.pos = nx; s.tl = performance.now(); s.cost += stepCost(from, nx); s.trail.push(nx); s.series.push(s.cost);
      if (set.tw.includes("fuel")) { r.fuel -= G.baseCost[nx]; if (r.stations.has(nx)) { r.fuel = r.cap; event(s, "refuelled at a charging station", "#22c55e"); } if (r.fuel < 0) { s.done = true; s.fail = "Out of fuel ✖ "; event(s, "✖ ran out of fuel (a slip took us off the planned fuel budget)", "#ef4444"); return; } }
      if (set.tw.includes("rush_hour")) r.tick = (r.tick + 1) % (r.tw?.rush_hour?.period || 12);
      let drifted = false;
      if (set.tw.includes("wind_drift") && Math.random() < (r.tw?.wind_drift?.drift_prob ?? 0.15)) {          // wind drift (transition model): one free extra cell downwind
        const w = WIND[r.tw?.wind_drift?.direction || "UP"], X = nx % N + w[0], Y = ((nx / N) | 0) + w[1];
        if (X >= 0 && Y >= 0 && X < N && Y < N && allowed(Y * N + X)) { nx = Y * N + X; s.pos = nx; s.trail.push(nx); s.series.push(s.cost); drifted = true; s.drifts = (s.drifts || 0) + 1; if (set.tw.includes("fuel") && r.stations.has(nx)) r.fuel = r.cap; event(s, "wind pushed the truck one cell – replanning", "#38bdf8"); }
      }
      const j = G.stopAt[nx]; if (j >= 0 && !s.delivered.has(nx) && deliverable(nx)) { s.delivered.add(nx); event(s, `delivered parcel ${j + 1}`, "#16a34a"); }
      if (rt === "chaser" && nx === s.rival) { s.cost += 8; s.hits++; s.rival = farCell(G); event(s, "collision with the chaser (+8)", "#ef4444"); }
      if (s.delivered.size >= G.stops.length) { s.done = true; event(s, `✔ finished, total cost ${s.cost}`); return; }
      if (slipped) { s.slips++; event(s, "↯ slipped sideways – replanning", "#f59e0b"); await doPlan(true, [], false); } else if (drifted) await doPlan(true, [], false); else s.pi++;
    } finally { s.busy = false; refreshStats(); if (s.done) { r.running = false; setRunning(false); } }
  }
  // with an order constraint a stop only counts as delivered once its predecessors are done (same rule as the planner)
  function deliverable(cell: number) {
    const r = R.current, G = r.G, s = r.sim; if (!r.enforce || !r.order.length) return true; const ord = r.order.map((n: number) => G.stops[n - 1]), j = ord.indexOf(cell);
    return (j >= 0 ? ord.slice(0, j) : ord).every((c: number) => s.delivered.has(c));
  }
  async function toggleRun() { const r = R.current; if (!r.sim) resetSim(); if (!r.sim) return; if (r.sim.done) resetSim(); setReplay(null); if (!r.sim.path.length) await doPlan(false); r.running = !r.running; setRunning(r.running); refreshStats(); }
  async function stepOnce() { const r = R.current; if (!r.sim) resetSim(); if (!r.sim) return; if (r.sim.done) resetSim(); setReplay(null); if (!r.sim.path.length) await doPlan(false); r.running = false; setRunning(false); await tick(); }
  fn.current = { toggleRun, plan: () => doPlan(false), reset: resetSim, night: () => upd("night", !R.current.set.night), heat: () => upd("heat", !R.current.set.heat), traffic: () => upd("traffic", !R.current.set.traffic), step: stepOnce };

  // ---------------------------------------------------------------- render loop
  const bits = (G: any, set: Set<number>) => G.stops.reduce((m: number, s: number, j: number) => m | (set.has(s) ? 1 << j : 0), 0);
  useEffect(() => {
    let raf = 0; const loop = (now: number) => {
      raf = requestAnimationFrame(loop); const r = R.current, c = cv.current; if (!r.G || !c || !r.sim || !window.CityMap || !r.bg) return;
      const ms = Math.round(520 / Math.pow(1.45, r.set.speed - 1) + 30); if (r.running && now - r.last >= ms) { r.last = now; tick(); }
      const ctx = c.getContext("2d")!, s = r.sim, G = r.G, cs = r.cs, set = r.set, ghost = r.ghost, rp = r.replay;
      const common = { heat: set.heat, traffic: set.traffic, cars: set.cars, explored: set.explored ? r.exploredSet : null };
      if (rp != null) { const tr = s.trail.slice(0, rp + 1), seen = new Set<number>(tr); window.CityMap.draw(ctx, G, r.bg, cs, now, { ...common, path: [], trail: tr, agent: tr[tr.length - 1], prevAgent: tr[Math.max(0, tr.length - 2)], frac: 1, rival: null, delivered: bits(G, seen) }); }
      else window.CityMap.draw(ctx, G, r.bg, cs, now, { ...common, path: ghost ? [] : [s.pos, ...s.path.slice(s.pi)], trail: s.trail, agent: s.pos, prevAgent: s.prev, frac: Math.min(1, (performance.now() - s.tl) / ms), rival: set.rival === "none" ? null : s.rival, delivered: bits(G, s.delivered) });
      const C = (i: number) => [(i % G.N + 0.5) * cs, (((i / G.N) | 0) + 0.5) * cs];
      if (r.visits) { ctx.save(); const v = r.visits; for (let i = 0; i < v.counts.length; i++) { if (!v.counts[i]) continue; ctx.fillStyle = `rgba(249,115,22,${0.15 + 0.6 * (v.counts[i] / v.max)})`; ctx.fillRect((i % G.N) * cs, Math.floor(i / G.N) * cs, cs, cs); } ctx.restore(); }
      if (r.field) { const f = r.field; ctx.save(); for (let rr = 0; rr < G.N; rr++) for (let cc = 0; cc < G.N; cc++) { const v = f.values[rr]?.[cc]; if (v == null) continue; ctx.fillStyle = `hsla(${220 - 220 * (v / Math.max(1, f.max))},85%,50%,.5)`; ctx.fillRect(cc * cs, rr * cs, cs, cs); } ctx.restore(); }
      if (ghost && ghost.length > 1) { ctx.save(); ctx.strokeStyle = "#e879f9"; ctx.lineWidth = Math.max(3, cs * 0.24); ctx.lineJoin = "round"; ctx.setLineDash([cs * 0.55, cs * 0.3]); ctx.lineDashOffset = -now / 40; ctx.shadowColor = "#d946ef"; ctx.shadowBlur = 8; ctx.beginPath(); ghost.forEach((i: number, k: number) => { const [a, b] = C(i); k ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.stroke(); ctx.restore(); }
      if (set.stations && set.tw.includes("fuel")) r.stations.forEach((i: number) => { const [a, b] = C(i); ctx.save(); ctx.fillStyle = "#16a34a"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a, b, cs * 0.36, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = `bold ${cs * 0.5}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("", a, b + 1); ctx.restore(); });
      const h = r.hover; if (h != null) { ctx.save(); ctx.strokeStyle = brushRef.current ? "#facc15" : "rgba(255,255,255,.9)"; ctx.lineWidth = 2; ctx.strokeRect((h % G.N) * cs + 1, ((h / G.N) | 0) * cs + 1, cs - 2, cs - 2); ctx.restore(); }
      window.CityMap.stamp(ctx, G, cs, stampRef.current, `planner ${set.alg.toUpperCase()}/${set.heur} · rival ${set.rival} · slip ${set.slip} · twists ${set.tw.join("+") || "none"} · ${G.N}×${G.N}${set.night ? " · night" : ""}${rp != null ? " · replay" : ""}`);
    }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, []);

  // ---------------------------------------------------------------- interaction
  function cellFromEvent(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = cv.current, G = R.current.G; if (!c || !G) return null;                       // instance not loaded yet (API still starting / not running)
    const rect = c.getBoundingClientRect(), sc = c.width / (rect.width || 1), cs = R.current.cs;
    const X = Math.floor(((e.clientX - rect.left) * sc) / cs), Y = Math.floor(((e.clientY - rect.top) * sc) / cs); return X < 0 || Y < 0 || X >= G.N || Y >= G.N ? null : { X, Y, i: Y * G.N + X };
  }
  async function paintAt(e: React.PointerEvent<HTMLCanvasElement>, first: boolean) {
    try { await paintAtUnsafe(e, first); } catch { say("edit failed – is the API running?"); }
  }
  async function paintAtUnsafe(e: React.PointerEvent<HTMLCanvasElement>, first: boolean) {
    const b = brushRef.current; if (!b) return; const cc = cellFromEvent(e); if (!cc || !Number.isInteger(cc.X) || !Number.isInteger(cc.Y)) return; const G = R.current.G, { X, Y, i } = cc;
    if (b.startsWith("move:")) { if (!first) return; const [, kind, k] = b.split(":"); const res = await api("/api/instance/move", { kind, index: +k || 0, cell: [Y, X] }); if (!res.ok) { say(res.error); return; } say(kind === "start" ? "Depot moved" : `Stop ${+k + 1} moved`); await loadInstance(true); return; }
    if (i === G.start || G.stopAt[i] >= 0 || G.T[i] === +b) return;
    window.CityMap.setTerrain(G, i, +b); G.baseCost[i] = G.cost[i]; G.code[i] = STYLE_TO_CODE[+b]; G.extra[i] = 0; await api("/api/instance/paint", { cells: [[Y, X, +b]] }); rebuildBg();
    const s = R.current.sim; s.path = []; s.pi = 0; if (R.current.running) await doPlan(true, [], false);
  }
  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const cc = cellFromEvent(e), G = R.current.G; R.current.hover = cc ? cc.i : null;
    if (!cc) { setHover(null); return; } const st = e.currentTarget.parentElement!.getBoundingClientRect();
    setHover({ x: e.clientX - st.left + 12, y: e.clientY - st.top + 12, text: `(${cc.Y}, ${cc.X}) · ${TERRAIN_LABEL[G.T[cc.i]]} · ${G.cost[cc.i] === Infinity ? "blocked" : "cost " + G.baseCost[cc.i] + (G.extra[cc.i] ? ` +${G.extra[cc.i]} traffic` : "")}${G.stopAt[cc.i] >= 0 ? ` · STOP ${G.stopAt[cc.i] + 1}` : ""}${cc.i === G.start ? " · DEPOT" : ""}${R.current.stations.has(cc.i) ? " · station" : ""}${R.current.field?.values?.[cc.Y]?.[cc.X] != null ? ` · h=${Math.round(R.current.field.values[cc.Y][cc.X] * 10) / 10}` : ""}` });
    if (dragging.current) paintAt(e, false);
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return; const k = e.key.toLowerCase(); const f = fn.current;
      if (k === " ") { e.preventDefault(); f.toggleRun(); } else if (k === "p") f.plan(); else if (k === "r") f.reset(); else if (k === "n") f.night(); else if (k === "h") f.heat(); else if (k === "t") f.traffic(); else if (k === "s") f.step(); else if (k === "?") setHelp((x) => !x); };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, []);

  async function generate(quiet = false) {
    const my = ++genSeq.current; setBusy("generating"); try {
      const d = await api("/api/instance/generate", { size: gen.size, stops: gen.stops, water: gen.water / 100, density: gen.density / 100, names: gen.names.split(",").map((x) => x.trim()).filter(Boolean), ids: gen.ids.split(",").map((x) => x.trim()).filter(Boolean), seed: gen.seed ? parseInt(gen.seed) : null });
      if (my !== genSeq.current) return;                  // a newer change already started: drop this stale answer
      setInst(d); buildMap(d); setPlan(null); setCmp(null); setOrder([]); if (!quiet) say(`New ${d.rows}×${d.cols} city generated`);
    } catch { if (my === genSeq.current) say("generation failed – is the API running?"); } if (my === genSeq.current) setBusy("");
  }
  const setG = (p: Partial<typeof gen>) => { genTouched.current = true; setGen((g) => ({ ...g, ...p })); };
  useEffect(() => {          // the map follows the sliders and fields: no Generate button to press
    if (!genTouched.current || !ready) return;
    const t = setTimeout(() => generate(true), 220); return () => clearTimeout(t);
  }, [gen.size, gen.stops, gen.water, gen.density, gen.seed, gen.names, gen.ids]);
  async function useWhich(which: string) { await api("/api/instance/use", { which }); await loadInstance(true); setCmp(null); setOrder([]); }
  const showRoute = (cells: number[][], label: string) => { const r = R.current; r.ghost = cells.map(idx); setGhostLabel(label); say(`Showing ${label} on the map`); };
  const savePng = () => cv.current?.toBlob((b) => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "delivery_city.png"; a.click(); });
  const presetOn = (name: string) => Object.entries(PRESETS[name]).every(([k, v]) => (Array.isArray(v) ? [...v].sort().join() === [...((S as any)[k] || [])].sort().join() : (S as any)[k] === v));
  const preset = (name: string) => { setS((p) => ({ ...p, ...PRESETS[name] })); say(`Preset “${name}” applied`); };
  const exportSession = () => { const blob = new Blob([JSON.stringify({ stamp: inst?.stamp, instance: inst?.name, settings: S, order, enforce, stats, history, plan: plan && { cost: plan.cost, moves: plan.moves, nodes: plan.nodes_expanded, ms: plan.runtime_ms, deliveries: plan.deliveries } }, null, 1)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "session.json"; a.click(); };
  function applyLlmPlan(a: any) {             // the LLM agent page hands over its plan_route arguments: set them here, then run (effect below)
    const alg = ALGS.includes(a.algorithm) ? a.algorithm : "astar", tw = (a.twists || []).filter((t: string) => TWISTS.includes(t)), avoid = a.avoid_terrain || [];
    setS((p) => ({ ...p, alg, tw, avoidMud: avoid.includes("mud"), avoidFord: avoid.includes("ford"), traffic: tw.includes("traffic") ? true : p.traffic }));
    const ord: number[] = a.order?.length ? a.order : a.first_stop ? [a.first_stop] : []; setOrder(ord); setEnforce(ord.length > 0); setTab("plan");
  }
  useEffect(() => {
    if (!handoff || !inst || !R.current.G) return; const h = handoff; setHandoff(null); say("Settings from the LLM agent applied");
    setTimeout(async () => { for (let i = 0; i < 40 && !R.current.sim; i++) await new Promise((ok) => setTimeout(ok, 150));   // wait for the map to be built
      if (!R.current.sim) return; const p = await fn.current.plan(); if (!p?.found) { say("The LLM's plan could not be solved on this map (check the stop numbers)"); return; } if (h.mode === "run") fn.current.toggleRun(); }, 500);
  }, [handoff, inst]);
  const bump = (k: string) => setPending(k);
  const consumed = () => setPending("");
  const [autoSlip, setAutoSlip] = useState(0.5);
  function viva(key: string) {
    if (key === "admissible") { setTab("heur"); bump("heur"); }
    else if (key === "slip") { upd("slip", 0.5); setAutoSlip(0.5); setTab("mc"); bump("mc"); }
    else if (key === "pruning") { setTab("game"); bump("game"); }
    else if (key === "memory") { setTab("exp"); bump("exp"); }
    else if (key === "optimal") { setTab("compare"); bump("compare"); }
    else if (key === "twists") { setS((p) => ({ ...p, tw: ["fuel", "rush_hour"], rival: "none", slip: 0.1 })); setTab("plan"); say("Fuel + rush hour on – running…"); setTimeout(() => fn.current.toggleRun(), 500); }
    else if (key === "live") { setBrush("move:stop:0"); setTab("plan"); say("Move-stop-1 brush active: click a free cell on the map"); }
    else if (key === "llm") router.push("/agent?auto=" + encodeURIComponent(reqs.find((r) => r.id === 14)?.text || "Use a fuel capacity of 30 and tell me whether it is enough."));
    else if (key === "partA") setTab("world");
  }
  const nStops = inst?.stops?.length || 0; const trailLen = R.current.sim?.trail?.length || 1;
  const stopStatus = (j: number) => { const s = R.current.sim, G = R.current.G; if (!s || !G) return "pending"; const c = G.stops[j]; return s.delivered.has(c) ? "delivered" : "pending"; };

  return (
    <>
      <Script src="/citymap.js" strategy="afterInteractive" onReady={() => setReady(true)} />
      <AppSwitch />
      <header className="top">
        <button className="iconbtn menu" aria-label="toggle sidebar" aria-expanded={side} onClick={() => setSide(!side)}><Icon name="menu" size={20} /></button>
        <div className="brand"><span className="logo" aria-hidden="true"><Logo size={38} /></span><div><h1>Planning dashboard <small className="h1sub">plan, run, compare</small></h1><div className="sub">{inst?.rows}×{inst?.cols} grid · rival {inst?.rival_type} (depth {inst?.rival_depth}) · slip {inst?.slip} · <code>{inst?.name}</code></div></div></div>
        <div className="crew" title="Group members on this instance">{String(inst?.stamp || "").split("|").map((m) => m.trim()).filter(Boolean).map((m) => { const nm = m.replace(/\s*\(.*$/, ""), id = (m.match(/\((.*?)\)/) || [])[1]; return <span key={m} title={m} className="member"><i>{nm.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</i><span>{nm}{id && <small>{id}</small>}</span></span>; })}</div>
        <div className="tools">
          <span className={`status ${apiOk === null ? "" : apiOk ? "on" : "off"}`}><span className="dot" />{apiOk ? (net.stale ? "Saved data (server unreachable)" : "API connected") : apiOk === false ? "API offline" : "connecting…"}</span>
          <button className="iconbtn" aria-label="llm settings" onClick={() => setLlmOpen(true)} title="Choose the LLM provider and enter an API key"><Icon name="chip" size={17} /><span>{llm.provider === "mock" ? "Simulated" : `${llm.provider} · ${llm.model}`}</span></button>
          <button className="iconbtn" aria-label="group" onClick={() => { setWelcome(false); setGrOpen(true); }} title="Edit, add or remove group members (names + CMS IDs)"><Icon name="users" size={17} /><span className="lbl">Group</span></button>
          <button className="iconbtn" aria-label="appearance" onClick={() => setApOpen(true)} title="Themes, accent colour, map filters"><Icon name="palette" size={17} /><span className="lbl">Appearance</span></button>
          <button className="iconbtn" aria-label="help" onClick={() => setHelp(true)} title="Help and shortcuts"><Icon name="help" size={17} /><span className="lbl">Help</span></button>
        </div>
      </header>
      {apiOk === false && <div className="banner">The backend is not reachable. Start it from the project root: <code>uvicorn api.server:app --port 8000</code> and reload this page.</div>}
      {grOpen && <GroupDialog welcome={welcome} onClose={() => { setGrOpen(false); setWelcome(false); }} onSaved={() => loadInstance(true)} />}
      {apOpen && <AppearanceDialog ap={ap} onChange={setAp} onClose={() => setApOpen(false)} />}
      {llmOpen && <LLMSettings cfg={llm} required={!llmReady(llm)} onSave={(c: any) => { const first = !llmReady(llm); setLlm(c); saveLlm(c); if (first && llmReady(c)) router.push("/agent"); }} onClose={() => setLlmOpen(false)} />}
      {help && <div className="modal" onClick={() => setHelp(false)}><div className="card" onClick={(e) => e.stopPropagation()}><h3 style={{ marginTop: 0 }}>What this interface can do</h3><table><tbody>{HELP.map(([k, v]) => <tr key={k}><td><b>{k}</b></td><td style={{ textAlign: "left" }}>{v}</td></tr>)}</tbody></table><div className="row" style={{ marginTop: 10 }}><button className="p" onClick={() => setHelp(false)}>Close</button><span className="mu">press ? to toggle</span></div></div></div>}
      <div className="wrap">
        {side && <div className="side">
          <details className="card" open><summary>Scenario presets</summary><div className="chips" style={{ marginTop: 8 }}>{Object.keys(PRESETS).map((p) => { const on = presetOn(p); return <button key={p} className={`chip preset ${on ? "on" : ""}`} aria-pressed={on} onClick={() => preset(p)}>{on && <Icon name="check" size={13} />}{p}</button>; })}</div></details>
          <details className="card" open><summary>Instance &amp; city generator</summary>
            <div className="row" style={{ margin: "8px 0" }}><button onClick={() => useWhich("official")}>Official pickle</button><button onClick={() => useWhich("city")}>City pickle</button></div>
            <label>Size <b>{gen.size}</b></label><input type="range" min={14} max={60} value={gen.size} onChange={(e) => setG({ size: +e.target.value })} />
            <label>Stops <b>{gen.stops}</b></label><input type="range" min={2} max={6} value={gen.stops} onChange={(e) => setG({ stops: +e.target.value })} />
            <label>Lakes / river <b>{gen.water}%</b></label><input type="range" min={0} max={45} value={gen.water} onChange={(e) => setG({ water: +e.target.value })} />
            <label>House density <b>{gen.density}%</b></label><input type="range" min={10} max={100} value={gen.density} onChange={(e) => setG({ density: +e.target.value })} />
            <label>Full names (comma separated)</label><input type="text" value={gen.names} onChange={(e) => setG({ names: e.target.value })} />
            <label>CMS IDs (comma separated)</label><input type="text" value={gen.ids} onChange={(e) => setG({ ids: e.target.value })} />
            <label>Seed (empty = sum of IDs)</label><input type="text" value={gen.seed} onChange={(e) => setG({ seed: e.target.value })} />
            <div className="row livegen" style={{ marginTop: 8 }}><span className={`livestate ${busy === "generating" ? "busy" : ""}`} role="status">{busy === "generating" ? "Updating map…" : "Map updates as you change these"}</span><button title="Try another random layout with the same settings" onClick={() => setG({ seed: String(Math.floor(Math.random() * 1e6)) })}>Shuffle layout</button></div></details>
          <details className="card" open><summary>Planner &amp; twists</summary>
            <label>Algorithm</label><select aria-label="algorithm" value={S.alg} onChange={(e) => upd("alg", e.target.value)}>{ALGS.map((a) => <option key={a} value={a}>{a.toUpperCase()}</option>)}</select>
            <label>Heuristic</label><select aria-label="heuristic" value={S.heur} onChange={(e) => upd("heur", e.target.value)}>{HEURS.map((a) => <option key={a}>{a}</option>)}</select>
            <div className="chips" style={{ marginTop: 6 }}>{TWISTS.map((t) => <button key={t} title={TWIST_INFO[t]} aria-pressed={S.tw.includes(t)} className={`chip preset ${S.tw.includes(t) ? "on" : ""}`} onClick={() => { const on = !S.tw.includes(t); upd("tw", on ? [...S.tw, t] : S.tw.filter((x: string) => x !== t)); }}>{t}</button>)}<button aria-pressed={S.avoidMud} className={`chip preset ${S.avoidMud ? "on" : ""}`} onClick={() => upd("avoidMud", !S.avoidMud)}>avoid mud</button><button aria-pressed={S.avoidFord} className={`chip preset ${S.avoidFord ? "on" : ""}`} onClick={() => upd("avoidFord", !S.avoidFord)}>avoid ford</button></div>
            {enforce && order.length > 0 && <div className="mu" style={{ marginTop: 6 }}>order enforced: {order.join(" → ")} → rest</div>}</details>
          <details className="card" open><summary>Rival, slip &amp; speed</summary>
            <label>Rival</label><select aria-label="rival" value={S.rival} onChange={(e) => upd("rival", e.target.value)}>{["interceptor", "chaser", "blocker", "none"].map((a) => <option key={a}>{a}</option>)}</select>
            <label>Slip probability <b>{S.slip.toFixed(2)}</b></label><input type="range" min={0} max={0.5} step={0.01} value={S.slip} onChange={(e) => upd("slip", +e.target.value)} />
            <label>Animation speed <b>{S.speed}</b></label><input type="range" min={1} max={10} value={S.speed} onChange={(e) => upd("speed", +e.target.value)} /></details>
          <details className="card" open><summary>View &amp; live edit</summary>
            <div className="chips" style={{ margin: "8px 0" }}>{([["night", "Night"], ["heat", "Heat-map"], ["traffic", "Traffic"], ["cars", "Cars"], ["explored", "Explored"], ["stations", "Stations"]] as [string, string][]).map(([k, l]) => <button key={k} className={`chip ${(S as any)[k] ? "p" : ""}`} onClick={() => upd(k, !(S as any)[k])}>{l}</button>)}</div>
            <label>Zoom <b>{S.zoom ? S.zoom + "px" : "auto"}</b></label><input type="range" min={0} max={40} value={S.zoom} onChange={(e) => upd("zoom", +e.target.value)} />
            <label>Brush / move tool</label>
            <select aria-label="brush" value={brush} onChange={(e) => setBrush(e.target.value)}><option value="">Off (hover for cell info)</option><optgroup label="Paint terrain"><option value="0">Road</option><option value="2">Grass</option><option value="4">Mud</option><option value="7">Ford (shallow river)</option><option value="6">House (blocked)</option><option value="5">Water (blocked)</option></optgroup>
              <optgroup label="Move (click a cell)"><option value="move:start">Move depot</option>{Array.from({ length: nStops }).map((_, k) => <option key={k} value={`move:stop:${k}`}>Move stop {k + 1}</option>)}</optgroup></select>
            <div className="mu">Edits go to the backend, so planners and the dispatcher use the changed city (viva: change a stop / terrain live).</div></details>
        </div>}
        <div className="main">
          {hero && !running && (stats["Cost so far"] ?? 0) === 0 && <div className="hero card" role="region" aria-label="quick start">
            <button className="x" aria-label="dismiss quick start" onClick={() => { setHero(false); try { localStorage.setItem("oel-hero", "off"); } catch {} }}>✕ </button>
            <h2>Plan, run and compare delivery routes</h2>
            <p className="mu">Start in three clicks, or load a ready-made scenario.</p>
            <div className="steps3"><button className="p" onClick={() => doPlan(false)}><b>1</b> Find best route</button><button className="p" onClick={toggleRun}><b>2</b> Start delivery</button><button className="p" onClick={() => setTab("compare")}><b>3</b> Benchmark all</button><button onClick={() => setApOpen(true)}>Change theme</button></div>
            <div className="chips" style={{ marginTop: 10 }}>{["Rush hour", "Fuel crunch", "Slippery + chaser", "Interceptor"].map((n) => <button key={n} className={`chip preset ${presetOn(n) ? "on" : ""}`} aria-pressed={presetOn(n)} onClick={() => preset(n)}>Try: {n}</button>)}</div>
          </div>}
          <div className="row" style={{ marginBottom: 10 }}>
            <button className="p" onClick={toggleRun}>{running ? "Pause" : "▶ Run"}</button><button onClick={stepOnce}>Step</button><button onClick={() => doPlan(false)}>Plan</button><button onClick={resetSim}>Reset</button>
            <button onClick={savePng}>PNG</button><button onClick={() => stage.current?.requestFullscreen?.()}>Fullscreen</button>
            {ghostLabel && <button onClick={() => { R.current.ghost = null; setGhostLabel(""); }}>✕ hide “{ghostLabel}”</button>}{field && <button onClick={() => setField(null)}>✕ hide h-field</button>}{visitSlip !== null && <button onClick={() => setVisits(null, 0)}>✕ hide visit map</button>}<button onClick={exportSession}>Session JSON</button>
          </div>
          <div className="stage" ref={stage} onPointerLeave={() => { R.current.hover = null; setHover(null); }}>
            <canvas ref={cv} aria-label="city map" onPointerDown={(e) => { dragging.current = true; paintAt(e, true); }} onPointerMove={onMove} onPointerUp={() => (dragging.current = false)} style={{ width: S.zoom > 0 ? undefined : "100%", maxWidth: S.zoom > 0 ? "none" : "100%", cursor: brush ? "crosshair" : "default", touchAction: brush ? "none" : "auto", filter: mapFilterCss(ap) }} />
            <div className="hud">
              {hud?.fuel && <div className="hudbox"><Gauge value={hud.fuel.v} max={hud.fuel.max} label="fuel" /></div>}
              {hud?.wind && <div className="hudbox">wind {hud.wind.arrow} {hud.wind.dir} · headwind +{hud.wind.extra} · drift {Math.round(hud.wind.p * 100)}%</div>}
              {hud?.rush && <div className="hudbox">tick {hud.rush.tick}/{hud.rush.per} · <span className={hud.rush.rush ? "rush" : "calm"}>{hud.rush.rush ? "RUSH HOUR ×2 roads" : "normal"}</span></div>}
            </div>
            {busy && busy !== "generating" && <div className="busy">{busy}…</div>}
            {hover && <div className="tip" style={{ left: hover.x, top: hover.y }}>{hover.text}</div>}
          </div>
          {trailLen > 1 && <div className="row" style={{ marginTop: 8 }}><span className="mu">replay</span><input aria-label="replay" type="range" min={0} max={trailLen - 1} value={replay ?? trailLen - 1} onChange={(e) => { R.current.running = false; setRunning(false); setReplay(+e.target.value >= trailLen - 1 ? null : +e.target.value); }} style={{ flex: 1 }} /><span className="mu">{replay == null ? "live" : `step ${replay}/${trailLen - 1}`}</span>{replay != null && <button onClick={() => setReplay(null)}>live</button>}</div>}
          <div className="legend">{[["#3b4048", "Road 1"], ["#8b6b43", "Bridge 1"], ["#5aa34c", "Grass 2"], ["#e3cf94", "Sand 2"], ["#7a5538", "Mud 5"], ["#6cc3de", "Ford ≫"], ["#2f78c4", "Water ✖ "], ["#b5543f", "House ✖ "], ["#fbbf24", "Planned"], ["#22d3ee", "Travelled"], ["#e879f9", "Shown route"], ["#7c5cff", "Explored"]].map(([c, l]) => <span key={l}><i style={{ background: c }} />{l}</span>)}</div>
          <div className="stats">{Object.entries(stats).map(([k, v]: any) => <div className="st" key={k}><span className="ic"><Icon name={STAT_ICON[k] || "clock"} size={18} /></span><div><small>{k}</small><b className={String(v).includes("✖ ") ? "bad" : String(v).includes("✔ ") ? "ok" : ""}>{typeof v === "number" ? Math.round(v * 100) / 100 : v}</b></div></div>)}</div>
          <div className="split">
            <div className="card"><h4 style={{ marginTop: 0 }}>Cumulative cost · delivery slip/replan theft/collision</h4><LineChart series={series} marks={marks} label="cost" /></div>
            <div className="card"><h4 style={{ marginTop: 0 }}>Event log</h4><div className="log">{log.length ? log.map((l, i) => <div key={i}>{l}</div>) : <span className="mu">Run or plan to see events.</span>}</div></div>
          </div>
          <div className="tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? "p" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
          <div className="card">
            <ErrorBoundary key={tab} label={tab}>
            {tab === "viva" && <VivaPanel onGo={viva} />}
            {tab === "plan" && <PlanPanel plan={plan} exploreK={exploreK} setExploreK={setExploreK} />}
            {tab === "route" && <RoutePanel plan={plan} G={R.current.G} status={stopStatus} order={order} setOrder={setOrder} enforce={enforce} setEnforce={setEnforce} nStops={nStops} />}
            {tab === "compare" && <ComparePanel auto={pending === "compare"} onConsumed={consumed} cmp={cmp} running={busy === "compare"} onShow={showRoute} onRun={async () => { setBusy("compare"); try { setCmp(await api("/api/compare", body())); } catch { say("compare failed"); } setBusy(""); }} />}
            {tab === "duel" && <DuelPanel getG={() => R.current.G} body={body} say={say} />}
            {tab === "heur" && <HeuristicPanel body={body} field={field} setField={setField} heur={S.heur} auto={pending === "heur"} onConsumed={consumed} />}
            {tab === "mc" && <MonteCarloPanel body={body} slip={S.slip} auto={pending === "mc"} onConsumed={consumed} autoSlip={autoSlip} onVisits={setVisits} />}
            {tab === "game" && inst && <GameLab inst={inst} slipDefault={S.slip} auto={pending === "game"} onConsumed={consumed} />}
            {tab === "llm" && inst && <DispatcherPanel requests={reqs} onRoute={showRoute} stamp={inst.stamp} auto={pending === "llm"} onConsumed={consumed} autoText={autoText} llmCfg={llm} llmLabel={llm.provider === "mock" ? "simulated model" : `${llm.provider} (${llm.model})`} onSettings={() => setLlmOpen(true)} />}
            {tab === "exp" && <ExperimentsPanel auto={pending === "exp"} onConsumed={consumed} />}
            {tab === "world" && <WorldPanel />}
            {tab === "history" && <HistoryPanel history={history} onClear={() => setHistory([])} />}
            {tab === "inst" && inst && <InstancePanel inst={inst} reload={() => loadInstance(true)} say={say} />}
            {tab === "results" && <ResultsPanel results={results} onLoad={() => api("/api/results").then(setResults).catch(() => setResults({ error: "could not load results" }))} />}
            </ErrorBoundary>
          </div>
        </div>
      </div>
      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
    </>
  );
}
