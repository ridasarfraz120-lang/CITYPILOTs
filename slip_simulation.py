"""search/slip_simulation.py - Executing a plan in the simulator: the truck slips (and, with the wind-drift twist, is pushed by the wind), and the agent replans after every slip / drift."""
import heapq, math, random, time
from .problem import DeliveryProblem
from .runner import plan_with


def path_to_station(world, state):
    """FUEL RECOVERY.  A slip or a wind push can leave the truck where no route to the goal fits in the fuel left.  Then the agent drives to the nearest charging
    station it can still reach (Dijkstra on fuel burnt) and plans again from there with a full tank.  Returns the moves, or None if no station is in reach."""
    r0, c0, _, fuel, _ = state; dist = {(r0, c0): 0}; heap = [(0, r0, c0, [])]
    while heap:
        d, r, c, path = heapq.heappop(heap)
        if d > dist[(r, c)]: continue
        if path and (r, c) in world.stations: return path
        for name, (dr, dc) in world.MOVES.items():
            nr, nc = r + dr, c + dc
            if not (0 <= nr < world.rows and 0 <= nc < world.cols) or world.cost_grid[nr][nc] == math.inf: continue
            nd = d + world.cost_grid[nr][nc]
            if nd > fuel or nd >= dist.get((nr, nc), math.inf): continue
            dist[(nr, nc)] = nd; heapq.heappush(heap, (nd, nr, nc, path + [name]))
    return None


def simulate_execution(instance, twists=(), constraints=None, slip=0.2, rng=None, algorithm="astar", heuristic="ours", max_steps=600, deadline=None, fuel_reserve=None):
    """Execute the plan in the TRUE world.  The planner assumes no slip (deterministic); with probability `slip` the truck moves sideways instead
       of as planned, so the old plan is wrong and the agent REPLANS from where it really is.  Fuel and rush hour come from the search problem itself.
       Returns a dict of counters, or None if no route exists."""
    rng = rng or random.Random(0); twists = tuple(twists)
    world = DeliveryProblem(instance, twists=twists, constraints=constraints); cols = world.cols
    reserve = (fuel_reserve if fuel_reserve is not None else int(max(v for row in world.cost_grid for v in row if v != math.inf))) if world.fuel_on else 0       # spare fuel on top of the distance to a station: enough to survive ONE slip into the most expensive terrain (the DRIVING planner only)
    slack = (2 * slip + (world.drift_prob if world.wind_on else 0.0)) if world.fuel_on else 0.0     # wasted moves per move: a slip wastes ~2 moves, a wind push 1
    mk = lambda st, rsv=0: DeliveryProblem(instance, twists=twists, constraints=dict(constraints or {}, fuel_reserve=rsv, fuel_safe=bool(world.fuel_on and rsv is not None), fuel_slack=slack), start=st[:2], delivered=st[2], start_state=st)

    unsafe = lambda st: plan_with(DeliveryProblem(instance, twists=twists, constraints=constraints, start=st[:2], delivered=st[2], start_state=st), algorithm, heuristic)

    def replan(st):
        """Returns (plan result, refuel detour).  1) a SAFE plan: every move keeps a charging station in fuel reach (+ margin).  2) if none exists and a station
        is reachable: refuel first (when in doubt, refuel).  3) last resort: a plan that ignores the safety margin."""
        r = plan_with(mk(st, reserve), algorithm, heuristic, node_limit=80_000 if world.fuel_on else None)
        if r.found_solution or not world.fuel_on: return r, None
        detour = path_to_station(world, st)
        return (r, detour) if detour else (unsafe(st), None)
    start = world.get_start_state()
    res, _ = replan(start)
    if not res.found_solution: res = unsafe(start)                   # (a full tank at the depot: the plain plan)
    if not res.found_solution: return None
    state, actions = start, list(res.action_list)
    out = {"completed": False, "cost": 0.0, "slips": 0, "drifts": 0, "refuel_detours": 0, "replans": 0, "steps": 0, "timeout": False, "visits": {state[0] * cols + state[1]: 1}, "trail": [state[:2]], "fuel_trail": [state[3]]}
    while not world.is_goal(state) and out["steps"] < max_steps:
        if deadline and time.time() > deadline: out["timeout"] = True; return out
        if not actions:                                              # (re)plan from the real state
            res, detour = replan(state)
            if detour: actions = detour; out["refuel_detours"] += 1; continue
            if not res.found_solution:
                out["fuel_left"], out["stuck_at"], out["stuck_state"] = state[3], state[:2], state; return out
            actions = list(res.action_list); out["replans"] += 1
        succ = {a: (st, c) for a, st, c in world.get_successors(state)}; planned = actions.pop(0); choice = planned
        if planned not in succ:                                      # the plan is no longer possible (for example out of fuel): replan
            actions = []; continue
        if rng.random() < slip and len(succ) > 1:                    # slip: a random OTHER move happens instead
            choice = rng.choice([a for a in succ if a != planned]); out["slips"] += 1; actions = []
        state, c = succ[choice]; out["cost"] += c; out["steps"] += 1
        k = state[0] * cols + state[1]; out["visits"][k] = out["visits"].get(k, 0) + 1; out["trail"].append(state[:2]); out["fuel_trail"].append(state[3])
        if world.wind_on and rng.random() < world.drift_prob:        # wind drift (twist 2): the wind pushes the truck one extra cell downwind -> the plan is wrong again
            pushed = world.drift_state(state)
            if pushed is not None:
                state, c2 = pushed; out["cost"] += c2; out["drifts"] += 1; actions = []
                k = state[0] * cols + state[1]; out["visits"][k] = out["visits"].get(k, 0) + 1; out["trail"].append(state[:2]); out["fuel_trail"].append(state[3])
    out["completed"] = world.is_goal(state); out["fuel_left"] = state[3]
    return out
