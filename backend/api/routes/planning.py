"""api/routes/planning.py - Planning, comparing, heuristic overlays, Monte Carlo, memory lab and scenario experiments.
"""
import random, time
import numpy as np
from fastapi import APIRouter
from data import loader as D
from map import city_generator as M
from algorithms import search as S, llm_agent as L
from algorithms.world.terrain import TERRAIN_NAMES
from ..schemas import MCReq, MemReq, PlanReq, ScnReq
from ..core import current, to_py

router = APIRouter()


def make_problem(inst, req: PlanReq):
    stops = [tuple(s) for s in inst["delivery_stops"]]
    cons = {"order": [stops[i - 1] for i in req.order], "forbidden_codes": {TERRAIN_NAMES[t] for t in req.avoid_terrain if t in TERRAIN_NAMES}, "extra_blocked": [tuple(c) for c in req.extra_blocked]}
    p = S.DeliveryProblem(inst, twists=req.twists, constraints=cons, start=tuple(req.start) if req.start else None, delivered=[tuple(d) for d in req.delivered])
    if req.start:                                            # replanning continues with the REAL fuel and time tick
        s0 = list(p.get_start_state())
        if p.fuel_on and req.fuel is not None: s0[3] = int(req.fuel)
        if p.rush_on and req.tick is not None: s0[4] = int(req.tick) % p.period
        p._start_state = tuple(s0)
    return p


@router.post("/api/plan")
def plan(req: PlanReq):
    inst = current(); p = make_problem(inst, req); cols = np.asarray(inst["terrain_grid"]).shape[1]; log = []
    if req.explore:                                          # record the order in which nodes are expanded (search visualiser)
        orig = p.get_successors
        def wrapped(state): log.append(state[0] * cols + state[1]); return orig(state)
        p.get_successors = wrapped
    kw = {"depth_limit": 40} if req.algorithm == "dls" else ({"maximum_depth": 40} if req.algorithm == "ids" else {})
    res = S.run_algorithm(p, req.algorithm, req.heuristic, **kw)
    cells = S.cells_visited_by_plan(p, res.action_list) if res.found_solution else []
    deliveries, state, cum = [], p.get_start_state(), 0.0
    stops_l = [tuple(x) for x in inst["delivery_stops"]]
    if res.found_solution:                                   # replay the plan to find WHEN each parcel is delivered
        for k_, a_ in enumerate(res.action_list):
            nxt = next(((st, c) for act, st, c in p.get_successors(state) if act == a_), None)
            if nxt is None: break
            cum += nxt[1]
            for cell in nxt[0][2] - state[2]: deliveries.append({"stop": stops_l.index(cell) + 1, "step": k_ + 1, "cost": cum})
            state = nxt[0]
    seen, order = set(), []
    for c in log:
        if c not in seen: seen.add(c); order.append(c)
    return to_py({"found": res.found_solution, "cost": res.solution_cost, "moves": len(res.action_list), "cells": cells, "actions": res.action_list,
                  "nodes_expanded": res.nodes_expanded, "stored_states": res.states_stored, "runtime_ms": round(res.runtime_seconds * 1000, 2),
                  "peak_memory_kb": round(res.peak_memory_kilobytes, 1), "explored": order[:8000], "explored_unique": len(order), "deliveries": deliveries, "stamp": D.stamp(inst)})


@router.post("/api/compare")
def compare(req: PlanReq):
    inst = current(); rows = []; p = make_problem(inst, req); big = np.asarray(inst["terrain_grid"]).size > 900
    for name, alg, h in (("BFS", "bfs", "ours"), ("UCS", "ucs", "ours"), ("Greedy [ours]", "greedy", "ours"), ("A* [ours]", "astar", "ours"), ("A* [mst+agent]", "astar", "mst_with_agent"),
                         ("A* [farthest]", "astar", "farthest_stop"), ("A* [nearest]", "astar", "nearest_stop"), ("A* [ours x3]", "astar", "inadmissible_x3")):
        cells_n = np.asarray(inst["terrain_grid"]).size
        if (big and req.twists and alg in ("bfs", "ucs")) or ("fuel" in req.twists and cells_n > 100 and (alg in ("bfs", "ucs") or name == "A* [nearest]")): continue   # too many states with fuel in the state
        r = S.run_algorithm(p, alg, h)
        rows.append({"algorithm": name, "found": r.found_solution, "cost": r.solution_cost, "nodes": r.nodes_expanded, "ms": round(r.runtime_seconds * 1000, 2), "kb": round(r.peak_memory_kilobytes, 1),
                     "cells": S.cells_visited_by_plan(p, r.action_list) if r.found_solution else []})
    return to_py({"rows": rows, "stamp": D.stamp(inst)})


@router.post("/api/heuristic_field")
def heuristic_field(req: PlanReq):
    """h(cell) for every passable cell (agent standing there, nothing delivered yet) - drawn as an overlay on the map."""
    inst = current(); p = make_problem(inst, req); s0 = p.get_start_state(); h = S.HEURISTICS[req.heuristic]; vals, mx = [], 0.0
    for r in range(p.rows):
        row = []
        for c in range(p.cols):
            if p.cost_grid[r][c] == float("inf"): row.append(None); continue
            v = float(h(p, (r, c, s0[2], s0[3], s0[4])))
            if v == float("inf"): row.append(None); continue                # a cell from which a stop can not be reached at all: no value (JSON can not carry inf)
            mx = max(mx, v); row.append(v)
        vals.append(row)
    return {"values": vals, "max": mx, "heuristic": req.heuristic, "stamp": D.stamp(inst)}


@router.post("/api/heuristics")
def heuristics_table(req: PlanReq):
    """Tightness + admissibility at the depot + A* effort for every heuristic (viva: 'why is it admissible?')."""
    inst = current(); req = req.model_copy(update={"twists": [t for t in req.twists if t != "fuel"]})   # fuel only enlarges the state space (h is unchanged) and would make the 7 A* runs very slow
    p = make_problem(inst, req); s0 = p.get_start_state(); opt = S.a_star_search(p).solution_cost; rows = []
    for name, h in S.HEURISTICS.items():
        h0 = float(h(p, s0)); r = S.measure(S.a_star_search, p, name, heuristic_function=h); checked, bad = S.count_consistency_violations(p, h, max_states=4000)
        rows.append({"heuristic": name, "h_start": round(h0, 2), "optimal": opt, "tightness": round(h0 / opt, 3) if opt else None, "admissible_at_start": h0 <= opt + 1e-9,
                     "astar_cost": r.solution_cost, "nodes": r.nodes_expanded, "ms": round(r.runtime_seconds * 1000, 2), "violations": bad, "checked": checked})
    return to_py({"rows": rows, "stamp": D.stamp(inst)})


def run_planner(p, algo, heur):
    return S.plan_with(p, algo, heur)


def mc_run(inst, req, twists, slip, rng, deadline):
    """One execution of the plan in the true world (the truck slips); every slip triggers a replan from the real state."""
    stops = [tuple(x) for x in inst["delivery_stops"]]
    cons = {"order": [stops[i - 1] for i in req.order], "forbidden_codes": {TERRAIN_NAMES[t] for t in req.avoid_terrain if t in TERRAIN_NAMES}}
    return S.simulate_execution(inst, twists=twists, constraints=cons, slip=slip, rng=rng, algorithm=req.algorithm, heuristic=req.heuristic, deadline=deadline)


@router.post("/api/montecarlo")
def montecarlo(req: MCReq):
    """Execute the plan with slips + replanning many times (no rival) -> cost distribution, replans, completion rate with 95% CI."""
    from scipy import stats as st
    inst = current(); t0 = time.time(); deadline = t0 + 40; out = []; truncated = False; ignored = []
    req = req.model_copy(update={"algorithm": req.algorithm if req.algorithm in L.ALGOS else "astar"})
    twists = list(req.twists)
    if "fuel" in twists and np.asarray(inst["terrain_grid"]).size > 100: twists.remove("fuel"); ignored.append("fuel")     # fuel multiplies the state space; hundreds of replans would take minutes
    for sp in req.slips:
        costs, repl, slps, done, vis = [], [], [], 0, {}
        for i in range(max(1, min(60, req.runs))):
            if time.time() > deadline: truncated = True; break
            r = mc_run(inst, req, twists, sp, random.Random(req.seed + i * 7919), deadline)
            if r is None: return {"error": "no feasible route under these constraints"}
            if r.get("timeout"): truncated = True; break
            done += bool(r["completed"]); costs.append(r["cost"]); repl.append(r["replans"]); slps.append(r["slips"])
            for k_, v_ in r["visits"].items(): vis[k_] = vis.get(k_, 0) + v_
        n = len(costs)
        if n == 0: continue
        mu = sum(costs) / n; hw = float(st.t.ppf(.975, n - 1) * np.std(costs, ddof=1) / n ** .5) if n > 1 else 0.0
        out.append({"slip": sp, "runs": n, "mean_cost": mu, "ci95": hw, "mean_replans": sum(repl) / n, "mean_slips": sum(slps) / n, "completed": done / n, "costs": costs, "visits": vis})
    cells_n = np.asarray(inst["terrain_grid"]).size
    for row in out:                                          # visit counts as a flat list (cell index -> count) for the map overlay
        flat = [0] * cells_n
        for k_, v_ in row["visits"].items(): flat[int(k_)] = v_
        row["visits"] = flat
    return to_py({"rows": out, "truncated": truncated, "ignored": ignored, "algorithm": req.algorithm, "stamp": D.stamp(inst)})


@router.post("/api/memory_lab")
def memory_lab(req: MemReq):
    """IDS vs A* under a memory limit (always on a small instance - IDS is exponential)."""
    inst = D.load_instance()
    if np.asarray(inst["terrain_grid"]).size > 100 or len(inst["delivery_stops"]) > 4:
        inst = M.generate_city_instance(inst["group_members"], size=8, n_stops=3, water=.1)
    p = S.DeliveryProblem(inst); full = S.measure(S.a_star_search, p, "A*", heuristic_function=S.h_ours); limit = req.limit or max(4, full.states_stored // 2)
    lim = S.measure(S.a_star_search, p, "A* (limited)", heuristic_function=S.h_ours, max_stored_states=limit); ids = S.measure(S.iterative_deepening_search, p, "IDS", maximum_depth=30)
    row = lambda r, nm: {"name": nm, "found": r.found_solution, "aborted": r.aborted_memory, "cost": r.solution_cost, "nodes": r.nodes_expanded, "stored": r.states_stored, "peak_kb": round(r.peak_memory_kilobytes, 1), "ms": round(r.runtime_seconds * 1000, 2)}
    return to_py({"rows": [row(full, "A* (unlimited)"), row(lim, f"A* (limit {limit} states)"), row(ids, "IDS (path only)")], "limit": limit, "needed": full.states_stored, "grid": np.asarray(inst["terrain_grid"]).shape, "stamp": D.stamp(inst)})


@router.post("/api/scenarios")
def scenarios(req: ScnReq):
    """N seeded generated scenarios per configuration -> mean +/- 95% CI (the Part E experiment, interactive)."""
    from scipy import stats as st
    inst = current(); seed0 = D.seed_from_ids(inst); n = max(3, min(30, req.n)); t0 = time.time(); truncated = False
    cfg = {"UCS": ("ucs", None), "A* ours": ("astar", "ours"), "A* mst+agent": ("astar", "mst_with_agent"), "A* farthest": ("astar", "farthest_stop"), "A* nearest": ("astar", "nearest_stop"), "Greedy ours": ("greedy", "ours")}
    acc = {k: {"nodes": [], "ms": [], "cost": []} for k in cfg}; used = 0
    for i in range(n):
        if time.time() - t0 > 40: truncated = True; break
        sc = M.generate_city_instance(inst["group_members"], size=max(8, min(24, req.size)), n_stops=4, water=.15, seed=seed0 + i); p = S.DeliveryProblem(sc); used += 1
        for k, (alg, h) in cfg.items():
            t1 = time.perf_counter(); r = run_planner(p, alg, h or "ours"); dt = (time.perf_counter() - t1) * 1000
            if r.found_solution: acc[k]["nodes"].append(r.nodes_expanded); acc[k]["ms"].append(dt); acc[k]["cost"].append(r.solution_cost)
    def ci(v):
        m = float(np.mean(v)) if v else 0.0; h = float(st.t.ppf(.975, len(v) - 1) * np.std(v, ddof=1) / len(v) ** .5) if len(v) > 1 else 0.0; return m, h
    rows = []
    for k, d in acc.items():
        (nm, nh), (tm, th), (cm, ch) = ci(d["nodes"]), ci(d["ms"]), ci(d["cost"]); rows.append({"configuration": k, "solved": len(d["nodes"]), "nodes": nm, "nodes_ci": nh, "ms": tm, "ms_ci": th, "cost": cm, "cost_ci": ch})
    opt = acc["A* ours"]["cost"]; gr = acc["Greedy ours"]["cost"]; sub = sum(1 for a, b in zip(opt, gr) if b > a + 1e-9)
    return to_py({"rows": rows, "scenarios": used, "truncated": truncated, "greedy_suboptimal": sub, "stamp": D.stamp(inst)})
