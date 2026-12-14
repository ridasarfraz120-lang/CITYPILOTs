"""tower/rival_task.py - Task 1: the rival agent. Minimax, Alpha-Beta and the evaluation function are the OEL ones
(algorithms/game); this file runs the experiments the project asks for and gives the city simulation a windowed move.
"""
import math, random, time
import numpy as np
from ..game import rival_game as RG
from ..game.alphabeta import alpha_beta, alpha_beta_best_agent_move, pruning_table
from ..game.minimax import minimax
from ..game.play_games import rival_choose_move, play_many, summarise, tune_weights, wilson_ci


ARENA_SIZES = (7, 9, 11, 13)
DEFAULT_ARENA = 11


def arena_instance(inst, size=None):
    """The Control Tower plays on a bigger, harder board than the 7x7 OEL window: a size x size window cut out of the REAL city grid
    (houses and water become walls), agent and rival start in opposite corners, and walls are only removed if a side cannot reach the parcel."""
    size = DEFAULT_ARENA if size is None else int(size)
    if size not in ARENA_SIZES: size = DEFAULT_ARENA
    codes = np.asarray(inst["terrain_grid"]); size = min(size, *codes.shape)
    if size == inst["game_window_size"]: return inst
    from data.official import derive_game_window
    d = derive_game_window(codes, tuple(inst["start_cell"]), [tuple(x) for x in inst["delivery_stops"]], size=size)
    return {**inst, **d}


def _games(inst):
    g = RG.RivalGame(inst["game_window_size"], inst["game_parcel_cell"], inst["evaluation_weights"], inst["game_blocked_cells"])
    rg = RG.RivalGame(g.window_size, g.parcel_cell, RG.RIVAL_TYPE_WEIGHTS[inst["rival_type"]], g.blocked_cells)
    return g, rg, tuple(inst["game_agent_start"]), tuple(inst["game_rival_start"])


def rival_report(inst, games=40, seed=None, max_depth=5, tune_games=6, arena=None):
    """Everything Task 1 asks for: nodes per depth, >= 30 games with 95% CIs, replanning, and the weight tuning experiment."""
    inst = arena_instance(inst, arena)
    g, rg, a0, r0 = _games(inst); seed = seed if seed is not None else sum(int(c) for _, c in inst["group_members"])
    t0 = time.time(); table = pruning_table(g, a0, r0, max_depth)
    slip = inst["slip_probability"]
    outs, turns, slips = play_many(g, rg, a0, r0, games, slip, seed, 3, inst["rival_depth_limit"])
    main = summarise(f"slip={slip}", outs, turns, slips)
    main["games_with_replan"] = sum(1 for s in slips if s > 0); main["replan_rate"] = round(main["games_with_replan"] / games, 3)
    main["total_replans"] = int(sum(slips)); main["replans_per_game_ci"] = _mean_ci(slips)
    by_slip = []
    for s in (0.0, slip, 0.3):
        o, t, sl = play_many(g, rg, a0, r0, games, s, seed, 3, inst["rival_depth_limit"])
        row = summarise(f"slip={s}", o, t, sl); row["slip"] = s; by_slip.append(row)
    by_depth = []
    for d in (1, 2, 3, 4):
        o, t, sl = play_many(g, rg, a0, r0, games, slip, seed, d, inst["rival_depth_limit"])
        row = summarise(f"our depth {d}", o, t, sl); row["agent_depth"] = d; by_depth.append(row)
    tuning = tune_weights(g.window_size, g.parcel_cell, g.blocked_cells, rg, a0, r0, slip, seed + 1, 3, inst["rival_depth_limit"], games=tune_games)
    return {"arena": g.window_size, "walls": len(g.blocked_cells), "rival_type": inst["rival_type"], "rival_depth": inst["rival_depth_limit"], "slip": slip, "weights": inst["evaluation_weights"],
            "rival_weights": RG.RIVAL_TYPE_WEIGHTS[inst["rival_type"]], "pruning": table, "summary": main, "by_slip": by_slip, "by_agent_depth": by_depth,
            "tuning": tuning[:8], "tuning_best": tuning[0], "seconds": round(time.time() - t0, 2),
            "features": ["race_lead (rival distance to parcel minus ours)", "keep_away (distance to the rival)", "progress (negative distance to the parcel)", "mobility (free neighbouring cells)"]}


def _mean_ci(xs):
    n = len(xs); m = sum(xs) / n; sd = math.sqrt(sum((x - m) ** 2 for x in xs) / max(1, n - 1)); h = 1.96 * sd / math.sqrt(n)
    return [round(m, 3), round(m - h, 3), round(m + h, 3)]


def play_trace(inst, seed=1, slip=None, depth=3, arena=None):
    """One game, move by move, for the dashboard animation."""
    inst = arena_instance(inst, arena)
    g, rg, a, r = _games(inst); slip = inst["slip_probability"] if slip is None else slip; rng = random.Random(seed)
    frames = [{"turn": 0, "agent": list(a), "rival": list(r), "event": "start"}]
    for turn in range(1, 41):
        move, values, nodes = alpha_beta_best_agent_move(g, a, r, depth); slipped = False
        if rng.random() < slip:
            others = [m for m in g.legal_moves(a) if m != move]
            if others: move = rng.choice(others); slipped = True
        a = move
        fr = {"turn": turn, "agent": list(a), "rival": list(r), "nodes": nodes, "slipped": slipped, "values": {f"{k[0]},{k[1]}": round(v, 2) for k, v in values.items()}}
        if g.is_terminal(a, r): fr["event"] = "win" if g.terminal_value(a, r) > 0 else "loss"; frames.append(fr); break
        r = rival_choose_move(rg, a, r, inst["rival_depth_limit"]); fr["rival"] = list(r)
        if g.is_terminal(a, r): fr["event"] = "win" if g.terminal_value(a, r) > 0 else "loss"
        frames.append(fr)
        if "event" in fr: break
    else:
        frames[-1]["event"] = "draw"
    return {"window": g.window_size, "parcel": list(g.parcel_cell), "blocked": [list(b) for b in g.blocked_cells], "frames": frames,
            "origin": list(inst.get("game_window_origin", (0, 0))), "rival_type": inst["rival_type"]}


# ---------- windowed adversarial move used by the city simulation ----------
WINDOW = 7


def window_origin(cell, rows, cols):
    return (min(max(cell[0] - WINDOW // 2, 0), rows - WINDOW), min(max(cell[1] - WINDOW // 2, 0), cols - WINDOW))


def local_game(inst, planner, vehicle, target, rival_type, weights=None):
    rows, cols = planner.rows, planner.cols; o = window_origin(vehicle, rows, cols)
    blocked = [(r - o[0], c - o[1]) for r in range(o[0], o[0] + WINDOW) for c in range(o[1], o[1] + WINDOW) if planner.grid[r, c] == math.inf]
    tl = (min(max(target[0] - o[0], 0), WINDOW - 1), min(max(target[1] - o[1], 0), WINDOW - 1))
    blocked = [b for b in blocked if b != tl]
    g = RG.RivalGame(WINDOW, tl, weights or inst["evaluation_weights"], blocked)
    rg = RG.RivalGame(WINDOW, tl, RG.RIVAL_TYPE_WEIGHTS[rival_type], blocked)
    return g, rg, o


def vehicle_move(inst, planner, vehicle, rival, target, rival_type, depth=3):
    """Our next cell chosen by Alpha-Beta against the rival inside a 7x7 window. Returns (cell, nodes)."""
    g, rg, o = local_game(inst, planner, vehicle, target, rival_type)
    a = (vehicle[0] - o[0], vehicle[1] - o[1]); r = (rival[0] - o[0], rival[1] - o[1])
    if not (0 <= r[0] < WINDOW and 0 <= r[1] < WINDOW): return None, 0
    move, _, nodes = alpha_beta_best_agent_move(g, a, r, depth)
    return (move[0] + o[0], move[1] + o[1]), nodes


def rival_move(inst, planner, vehicle, rival, target, rival_type, depth, rng):
    """Rival policy: greedy walk towards its goal; inside the window it searches with Alpha-Beta like in Task 1."""
    if abs(rival[0] - vehicle[0]) + abs(rival[1] - vehicle[1]) <= 4:
        g, rg, o = local_game(inst, planner, vehicle, target, rival_type)
        a = (vehicle[0] - o[0], vehicle[1] - o[1]); r = (rival[0] - o[0], rival[1] - o[1])
        if 0 <= r[0] < WINDOW and 0 <= r[1] < WINDOW:
            m = rival_choose_move(rg, a, r, depth)
            if m is not None: return (m[0] + o[0], m[1] + o[1]), True
    goal = {"chaser": vehicle, "interceptor": target, "blocker": ((vehicle[0] + target[0]) // 2, (vehicle[1] + target[1]) // 2)}[rival_type]
    best, bd = rival, 10 ** 9
    for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        n = (rival[0] + dr, rival[1] + dc)
        if 0 <= n[0] < planner.rows and 0 <= n[1] < planner.cols and planner.grid[n] != math.inf:
            d = abs(n[0] - goal[0]) + abs(n[1] - goal[1]) + rng.random() * 0.1
            if d < bd: best, bd = n, d
    return best, False
