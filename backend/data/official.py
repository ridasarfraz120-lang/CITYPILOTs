"""data/official.py - ADAPTER: the instructor's oel_instance.py  ->  OUR instance dict (the same keys the whole project already uses).

  python scripts/make_instance.py --mode official        # (one command) names + CMS IDs from the saved group  ->  data/instance.pkl

What the adapter does (every line is explainable in the viva):
  1. runs the INSTRUCTOR's make_instance(cms_ids)  (data/oel_instance.py, unchanged)  ->  instance dict + grid with values -1/0/1/2/3
  2. translates the grid into OUR terrain codes (world/terrain.py):  -1 blocked -> 3,  ford 3 -> 4   (road, grass, mud keep 0, 1, 2)
  3. copies the official numbers: terrain-cost table (road/grass/mud/FORD), start, 4-6 stops, rival type, rival depth, slip probability
  4. maps the two assigned twists to our twist switches (fuel_limit_with_charging_stations -> fuel, wind_drift -> wind_drift, rush_hour_time_varying_costs -> rush_hour)
     and adds OUR proposed third twist (traffic).  Twists we have not built are reported, never silently ignored.
  5. fills what the official script does not give: charging stations + fuel capacity (tank = 1.5 x the smallest tank that still allows a route, so fuel really matters),
     the wind (direction from the instance id), the traffic overlay, and the reduced Part-C game window cut out of the REAL grid around the nearest stop.
"""
import hashlib, importlib.util, os
import numpy as np
from collections import deque
from . import loader as D
from algorithms.world.terrain import ROAD, BLOCKED, OFFICIAL_TO_CODE, OFFICIAL_NAME_TO_CODE

HERE = os.path.dirname(os.path.abspath(__file__))
TWIST_MAP = {"fuel_limit_with_charging_stations": "fuel", "wind_drift": "wind_drift", "rush_hour_time_varying_costs": "rush_hour"}   # official name -> our switch
THIRD_TWIST = "traffic"                                                                                                              # our own proposed third twist
EVAL_WEIGHTS = {"race_lead": 3.0, "keep_away": 1.0, "progress": 1.0, "mobility": 0.5}


def load_official_module(path=None):
    """Import the instructor's script as-is (copy it to backend/data/oel_instance.py)."""
    path = path or os.path.join(HERE, "oel_instance.py")
    if not os.path.exists(path): raise FileNotFoundError(f"{path} not found - copy the instructor's oel_instance.py into backend/data/")
    spec = importlib.util.spec_from_file_location("oel_instance", path); mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod


def translate_grid(official_grid):
    """official values (-1 blocked, 0 road, 1 grass, 2 mud, 3 ford)  ->  our terrain codes (world/terrain.py)."""
    g = np.asarray(official_grid); out = np.full(g.shape, BLOCKED, dtype=int)
    for k, v in OFFICIAL_TO_CODE.items(): out[g == k] = v
    return out


def _rng(official, salt):
    return np.random.default_rng(int(hashlib.sha256((official["instance_id"] + salt).encode()).hexdigest()[:12], 16))


def _traffic_overlay(codes, rng):
    """Our third twist: a static congestion overlay (0..3 extra cost) - heavier on roads near the centre of the city."""
    n, m = codes.shape; g = rng.random((n // 4 + 3, m // 4 + 3)); tr = np.zeros((n, m), int)
    for r in range(n):
        for c in range(m):
            if codes[r, c] == ROAD:
                core = 1.2 - .6 * np.hypot(c - m / 2, r - n / 2) / (max(n, m) / 2); noise = g[r // 4, c // 4]
                tr[r, c] = int(round(3 * min(1, max(0, (.2 + noise) * core))))
    return tr


def derive_game_window(codes, start, stops, size=7):
    """Part C reduced game cut out of the REAL grid: a size x size window centred on the stop nearest to the depot.  Blocked cells of the real grid inside the
    window become blocked game cells.  The agent starts in the window corner nearest the depot, the rival in the opposite corner (both kept free), and
    cells are un-blocked (nearest the parcel first) until both can reach the parcel, so the game is always playable."""
    n, m = codes.shape; md = lambda a, b: abs(a[0] - b[0]) + abs(a[1] - b[1])
    parcel = min(stops, key=lambda s: md(s, start)); h = size // 2
    r0 = int(min(max(parcel[0] - h, 0), n - size)); c0 = int(min(max(parcel[1] - h, 0), m - size))
    corners = [(0, 0), (0, size - 1), (size - 1, 0), (size - 1, size - 1)]
    near = lambda k: md((r0 + k[0], c0 + k[1]), start)
    agent = min(corners, key=near); rival = (size - 1 - agent[0], size - 1 - agent[1]); pw = (parcel[0] - r0, parcel[1] - c0)
    blocked = {(r, c) for r in range(size) for c in range(size) if codes[r0 + r, c0 + c] == BLOCKED} - {agent, rival, pw}

    def ok(blk):
        for src in (agent, rival):
            seen, q = {src}, deque([src])
            while q:
                r, c = q.popleft()
                for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < size and 0 <= nc < size and (nr, nc) not in blk and (nr, nc) not in seen: seen.add((nr, nc)); q.append((nr, nc))
            if pw not in seen: return False
        return True
    while blocked and not ok(blocked): blocked.remove(min(blocked, key=lambda b: md(b, pw)))
    return {"game_window_size": size, "game_blocked_cells": sorted(blocked), "game_agent_start": agent, "game_rival_start": rival, "game_parcel_cell": pw,
            "game_window_origin": (r0, c0), "game_parcel_global": tuple(parcel)}


def calibrate_fuel(inst):
    """Charging stations + fuel capacity.  We find the SMALLEST tank for which a route still exists, then give the truck 50% more.  So the fuel twist is
    binding (the plan must detour to charging stations and costs more than the no-fuel plan) but the instance is never unsolvable."""
    from algorithms import search as S
    codes = np.asarray(inst["terrain_grid"]); n, m = codes.shape; rng = _rng(inst["official"], "stations")
    roads = [(int(r), int(c)) for r, c in np.argwhere(codes == ROAD)]; k = min(len(roads), max(6, n * m // 60))
    inst["twists"]["fuel"]["stations"] = [roads[i] for i in sorted(rng.choice(len(roads), size=k, replace=False))]
    tw = ["fuel"]
    cap = 8
    while cap < 400:
        inst["twists"]["fuel"]["capacity"] = cap
        if S.a_star_search(S.DeliveryProblem(inst, twists=tw), "A*", heuristic_function=S.h_ours).found_solution: break
        cap += 2
    inst["twists"]["fuel"]["min_capacity"] = cap; inst["twists"]["fuel"]["capacity"] = int(np.ceil(cap * 1.5))
    return inst


def build_official_instance(members, script=None, calibrate=True):
    """members = [(full name, CMS ID), ...] -> our instance dict built from the instructor's generator."""
    mod = load_official_module(script); ids = [str(i) for _, i in members]
    off, grid = mod.make_instance(ids)
    codes = translate_grid(grid); costs = {OFFICIAL_NAME_TO_CODE[k]: v for k, v in off["terrain_cost"].items()}
    start = tuple(off["start"]); stops = [tuple(s) for s in off["delivery_stops"]]
    assigned = list(off["twists"]); mapped = [TWIST_MAP[t] for t in assigned if t in TWIST_MAP]; unsupported = [t for t in assigned if t not in TWIST_MAP]
    inst = {"group_members": [tuple(m) for m in members], "terrain_grid": codes, "terrain_costs": costs, "blocked_terrain_codes": [BLOCKED],
            "start_cell": start, "delivery_stops": stops, "rival_type": off["adversary"], "rival_depth_limit": int(off["adversary_search_depth"]),
            "slip_probability": float(off["slip_probability"]), "evaluation_weights": dict(EVAL_WEIGHTS),
            "official": {"instance_id": off["instance_id"], "grid_size": off["grid_size"], "terrain_cost": off["terrain_cost"], "obstacle_density": off["obstacle_density"],
                         "assigned_twists": assigned, "unsupported_twists": unsupported, "third_twist": THIRD_TWIST, "source": "oel_instance.py"}}
    inst.update(derive_game_window(codes, start, stops))
    inst["twists"] = D.default_twists(codes, inst); tw = inst["twists"]
    tw["traffic"]["extra_cost"] = _traffic_overlay(codes, _rng(inst["official"], "traffic")).tolist()
    tw["enabled"] = mapped + [THIRD_TWIST]
    if "fuel" in mapped and calibrate: calibrate_fuel(inst)
    elif "fuel" in mapped: pass
    return inst
