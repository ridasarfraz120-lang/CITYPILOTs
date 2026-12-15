"""search/ids.py - Iterative-Deepening Search (Lab 5). Runs depth-limited search with limit 0, 1, 2 ... : DFS memory, BFS-like answer."""
from .problem import SearchResult
from .dls import depth_limited_search



def iterative_deepening_search(problem, name="IDS", maximum_depth=30, node_budget=2_000_000):
    res = SearchResult(name); total, reached = 0, maximum_depth
    for limit in range(maximum_depth + 1):
        d = depth_limited_search(problem, "DLS", depth_limit=limit, node_budget=max(1, node_budget - total)); total += d.nodes_expanded
        if d.found_solution:
            res.found_solution, res.action_list, res.solution_cost, reached = True, d.action_list, d.solution_cost, limit; break
        if d.dls_outcome == "failure" or total >= node_budget: break
    res.nodes_expanded, res.largest_frontier_size, res.states_stored = total, reached, reached   # only one path stored
    return res
