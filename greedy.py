"""search/greedy.py - Greedy Best-First Search (Lab 6). Priority = h(n) only: fast, not optimal."""
import heapq
from .heuristics import h_ours
from .problem import SearchNode, SearchResult, expand_node, rebuild_action_list



def greedy_best_first_search(problem, name="Greedy", heuristic_function=h_ours):
    res = SearchResult(name); tie = 0; start = SearchNode(problem.get_start_state())
    heap, seen = [(heuristic_function(problem, start.state), tie, start)], {start.state}
    while heap:
        res.largest_frontier_size = max(res.largest_frontier_size, len(heap))
        _, _, cur = heapq.heappop(heap); res.nodes_expanded += 1
        if problem.is_goal(cur.state):
            res.found_solution, res.action_list, res.solution_cost = True, rebuild_action_list(cur), cur.path_cost_so_far
            res.states_stored = len(seen); return res
        for child in expand_node(problem, cur):
            if child.state in seen: continue
            seen.add(child.state); tie += 1
            heapq.heappush(heap, (heuristic_function(problem, child.state), tie, child))
    return res
