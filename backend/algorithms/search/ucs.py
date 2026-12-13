"""search/ucs.py - Uniform-Cost Search (Lab 4). Always expands the cheapest path so far (priority = g); optimal for any cost."""
import heapq
import math
from .problem import SearchNode, SearchResult, expand_node, rebuild_action_list, fuel_dominated



def uniform_cost_search(problem, name="UCS"):
    res = SearchResult(name); tie = 0; start = SearchNode(problem.get_start_state())
    heap, best = [(0, tie, start)], {start.state: 0}
    done = {} if getattr(problem, "fuel_on", False) else None     # fuel dominance (same idea as in A*, see problem.fuel_dominated)
    while heap:
        res.largest_frontier_size = max(res.largest_frontier_size, len(heap))
        g, _, cur = heapq.heappop(heap)
        if g > best[cur.state]: continue
        if done is not None:
            if fuel_dominated(done, cur): continue
        res.nodes_expanded += 1
        if problem.is_goal(cur.state):
            res.found_solution, res.action_list, res.solution_cost = True, rebuild_action_list(cur), cur.path_cost_so_far
            res.states_stored = len(best); return res
        for child in expand_node(problem, cur):
            if child.path_cost_so_far < best.get(child.state, math.inf):
                best[child.state] = child.path_cost_so_far; tie += 1
                heapq.heappush(heap, (child.path_cost_so_far, tie, child))
    return res
