"""search/heuristics.py - Heuristics for informed search (Lab 6): YOUR own heuristic h_ours, two baselines, ablation variants and an inadmissible variant."""


# ------------------------------------------------------------------ heuristics
def remaining_stops(problem, state):
    return [s for s in problem.delivery_stops if s not in state[2]]


def manhattan(a, b):
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def mst_length(cells, dist=manhattan):
    """Prim's algorithm on a distance function (default Manhattan; the planners pass problem.lb)."""
    if len(cells) <= 1: return 0
    inside, outside, total = [cells[0]], list(cells[1:]), 0
    while outside:
        d, cell = min(((dist(i, o), o) for i in inside for o in outside), key=lambda p: p[0])
        total += d; inside.append(cell); outside.remove(cell)
    return total


def h_nearest(problem, state):                       # baseline 1
    rem = remaining_stops(problem, state)
    return min(problem.lb_to_stop(state[:2], s) for s in rem) if rem else 0


def h_farthest(problem, state):                      # baseline 2
    rem = remaining_stops(problem, state)
    return max(problem.lb_to_stop(state[:2], s) for s in rem) if rem else 0


def h_mst_with_agent(problem, state):                # notebook heuristic: MST over agent + remaining stops
    rem = remaining_stops(problem, state)
    return mst_length([state[:2]] + rem, problem.lb) if rem else 0


def h_ours(problem, state):
    """OUR HEURISTIC: MST(remaining stops) + distance from agent to the NEAREST remaining stop, with TRUE shortest-path distances between the stops / to the nearest stop (Dijkstra tables in problem.py; floor c_min x Manhattan).  Admissible: any plan enters its first remaining stop s1 (cost >= d(agent,s1) >= d_min) and then its
    path through the other stops is a connected set touching all of them (cost >= MST); every distance is a lower bound of the true travel cost, and
    traffic and rush hour only add cost.  It dominates h_mst_with_agent and both baselines."""
    cache = problem.__dict__.setdefault("_h_ours_cache", {})            # h depends only on (cell, delivered set): states that differ in fuel / tick share it
    key = (state[0], state[1], state[2]); v = cache.get(key)
    if v is not None: return v
    rem = remaining_stops(problem, state)
    if not rem: cache[key] = 0; return 0
    msts = problem.__dict__.setdefault("_h_mst_cache", {})                # the MST between the remaining stops does not depend on where the agent is
    m = msts.get(state[2])
    if m is None: m = msts[state[2]] = mst_length(rem, problem.lb)
    v = m + min(problem.lb_to_stop(state[:2], s) for s in rem)
    cache[key] = v; return v


def h_ours_no_entry(problem, state):                 # ABLATION: drop the agent->nearest-stop term
    rem = remaining_stops(problem, state)
    return mst_length(rem, problem.lb) if rem else 0


def h_ours_unscaled(problem, state):                 # ABLATION: ignore the terrain minimum cost (scale = 1)
    rem = remaining_stops(problem, state)
    return (mst_length(rem) + min(manhattan(state[:2], s) for s in rem)) if rem else 0


def h_inadmissible(problem, state, factor=3):        # faster but may return a worse plan
    return factor * h_ours(problem, state)


HEURISTICS = {"ours": h_ours, "mst_with_agent": h_mst_with_agent, "nearest_stop": h_nearest, "farthest_stop": h_farthest,
              "ours_no_entry_term": h_ours_no_entry, "ours_unscaled": h_ours_unscaled, "inadmissible_x3": h_inadmissible}


def count_consistency_violations(problem, h, max_states=60_000):
    """h(s) <= step_cost + h(s') for every explored transition?"""
    s0 = problem.get_start_state(); todo, seen, checked, bad = [s0], {s0}, 0, 0
    while todo and len(seen) < max_states:
        s = todo.pop()
        for _, s2, c in problem.get_successors(s):
            checked += 1
            if h(problem, s) > c + h(problem, s2) + 1e-9: bad += 1
            if s2 not in seen: seen.add(s2); todo.append(s2)
    return checked, bad
