"""map/city_generator.py - realistic city instance generator (roads, avenues, lakes, river, bridges, houses, parks, traffic overlay).
Deterministic from the CMS IDs; produces the SAME keys as the instructor pickle plus drawing layers (style_grid, zone_grid, road_class_grid)."""
import math
import numpy as np
from data.loader import default_twists

STYLE = dict(road=0, bridge=1, grass=2, sand=3, mud=4, water=5, house=6, ford=7)      # drawing types (match map/citymap.js)
STYLE_TO_CODE = {0: 0, 1: 0, 2: 1, 3: 1, 4: 2, 5: 3, 6: 3, 7: 4}                 # -> terrain code (0 road,1 grass,2 mud,3 blocked,4 FORD)
CITY_COSTS = {0: 1, 1: 2, 2: 5, 4: 8}

def _noise(rng, n, sc):
    g = rng.random((sc + 2, sc + 2)); xs = np.linspace(0, sc, n, endpoint=False)
    x0 = xs.astype(int); t = xs - x0; t = t * t * (3 - 2 * t); tx, ty = t[None, :], t[:, None]
    a, b = g[np.ix_(x0, x0)], g[np.ix_(x0, x0 + 1)]
    c, d = g[np.ix_(x0 + 1, x0)], g[np.ix_(x0 + 1, x0 + 1)]
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty


def _fbm(rng, n, sc):
    return .55 * _noise(rng, n, sc) + .3 * _noise(rng, n, sc * 2) + .15 * _noise(rng, n, sc * 4)


def generate_city_instance(members, size=24, blk=5, water=0.20, density=0.7, n_stops=5, seed=None):
    """members = [(full_name, cms_id), ...]. Returns an instance dict (same keys as the instructor pickle)."""
    if seed is None:
        seed = sum(int("".join(ch for ch in str(i) if ch.isdigit()) or 0) for _, i in members)
    rng = np.random.default_rng(seed); N = size
    el, zn, pk, fo, mu = _fbm(rng, N, 2 + N // 16), _fbm(rng, N, 3), _fbm(rng, N, 5), _fbm(rng, N, 4), _noise(rng, N, 7)
    RC = np.zeros((N, N), int); vx = np.zeros(N, int); hy = np.zeros(N, int)
    for arr in (vx, hy):                                      # avenues every 3rd line, streets in between
        p, k = 2 + int(rng.integers(0, blk)), 0
        while p < N - 2:
            arr[p] = 2 if k % 3 == 0 else 1; p += max(4, blk + int(rng.integers(-1, 2))); k += 1
        arr[0] = arr[-1] = 2
    for y in range(N):
        for x in range(N):
            v, h = vx[x], hy[y]
            if v == 1 and rng.random() < .12: v = 0
            if h == 1 and rng.random() < .12: h = 0
            RC[y, x] = max(v, h)
    wm = np.zeros((N, N), bool)                               # lakes + one meandering river
    if water > 0:
        wm |= el < .26 + water * .45
        if water > .05:
            vert, c0 = rng.random() < .5, N * (.25 + .5 * rng.random())
            amp, f, ph = N * .13, .12 + rng.random() * .1, rng.random() * 6
            hw = 1.6 if water > .3 else .9
            for t in range(N):
                cc = c0 + amp * math.sin(t * f + ph)
                for q in range(max(0, int(cc) - 2), min(N, int(cc) + 4)):
                    if abs(q - cc) <= hw:
                        wm[(t, q) if vert else (q, t)] = True

    def near(A, y, x):
        return A[max(0, y - 1):y + 2, max(0, x - 1):x + 2].sum() - int(A[y, x]) > 0

    T = np.zeros((N, N), int); Z = np.zeros((N, N), int); roadmask = RC > 0
    for y in range(N):
        for x in range(N):
            if wm[y, x]:
                T[y, x] = (1 if (RC[y, x] == 2 or rng.random() < .33) else 5) if RC[y, x] else (7 if rng.random() < .14 else 5); continue      # river cell without a road: sometimes a FORD (shallow, passable, costly)
            if RC[y, x]:
                T[y, x] = 0; continue
            nw, nr = near(wm, y, x), near(roadmask, y, x); dz = math.hypot(x - N / 2, y - N / 2) / (N / 2)
            z = 1 if (zn[y, x] > .53 and dz < .75) else 2 if pk[y, x] > .6 else 3 if fo[y, x] > .57 else 0
            Z[y, x] = z
            if nw and rng.random() < .8: T[y, x] = 3
            elif z == 1: T[y, x] = 6 if rng.random() < ((.6 + .38 * density) if nr else (.5 + .3 * density)) else 2
            elif z == 0: T[y, x] = 6 if ((nr and rng.random() < density * .92) or (not nr and rng.random() < density * .22)) else (4 if mu[y, x] > .66 else 2)
            else: T[y, x] = 4 if mu[y, x] > .8 else 2
    code = np.vectorize(STYLE_TO_CODE.get)(T)
    comp = -np.ones((N, N), int); best, bs, cid = -1, 0, 0     # largest connected passable region
    for sy in range(N):
        for sx in range(N):
            if comp[sy, sx] >= 0 or code[sy, sx] == 3: continue
            stack, comp[sy, sx], cnt = [(sy, sx)], cid, 0
            while stack:
                y, x = stack.pop(); cnt += 1
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = y + dy, x + dx
                    if 0 <= ny < N and 0 <= nx < N and comp[ny, nx] < 0 and code[ny, nx] != 3:
                        comp[ny, nx] = cid; stack.append((ny, nx))
            if cnt > bs: bs, best = cnt, cid
            cid += 1
    pool = [(y, x) for y in range(N) for x in range(N) if comp[y, x] == best]
    for y in range(N):                                        # unreachable passable cells become scenery -> always solvable
        for x in range(N):
            if code[y, x] != 3 and comp[y, x] != best:
                code[y, x] = 3; T[y, x] = 6
    roads = [p for p in pool if T[p] == 0]
    start = roads[int(rng.integers(0, len(roads)))] if roads else pool[0]
    md = lambda a, b: abs(a[0] - b[0]) + abs(a[1] - b[1]); stops = []
    for _ in range(20000):
        if len(stops) >= n_stops: break
        c = pool[int(rng.integers(0, len(pool)))]
        if md(c, start) >= max(3, N // 4) and all(md(c, s) >= 3 for s in stops): stops.append(c)
    inst = {
        "group_members": [tuple(m) for m in members], "terrain_grid": code, "terrain_costs": dict(CITY_COSTS),
        "blocked_terrain_codes": [3], "start_cell": tuple(start), "delivery_stops": stops,
        "rival_type": ["chaser", "blocker", "interceptor"][seed % 3], "rival_depth_limit": 3 + seed % 4,
        "slip_probability": round(.10 + (seed % 21) / 100, 2), "game_window_size": 7, "game_blocked_cells": [(2, 2), (4, 4)],
        "game_agent_start": (0, 0), "game_rival_start": (6, 6), "game_parcel_cell": (3, 3),
        "evaluation_weights": {"race_lead": 3.0, "keep_away": 1.0, "progress": 1.0, "mobility": 0.5},
        "style_grid": T, "zone_grid": Z, "road_class_grid": RC,
        "generator": {"size": N, "blk": blk, "water": water, "density": density, "seed": seed},
    }
    inst["twists"] = default_twists(code, inst)
    st = [p for p in roads]; rr = np.random.default_rng(seed + 11)
    idx = rr.choice(len(st), size=min(max(3, N // 4), len(st)), replace=False)
    inst["twists"]["fuel"]["stations"] = [st[i] for i in idx]
    tr = np.zeros((N, N), int); tn = _fbm(rr, N, 4)           # static congestion overlay (3rd-twist candidate)
    for y in range(N):
        for x in range(N):
            if T[y, x] <= 1:
                core = 1.2 - .6 * math.hypot(x - N / 2, y - N / 2) / (N / 2)
                tr[y, x] = int(round(3 * min(1, max(0, (.2 + tn[y, x]) * core * (1.15 if RC[y, x] == 2 else .8)))))
    inst["twists"]["traffic"]["extra_cost"] = tr.tolist()
    return inst
