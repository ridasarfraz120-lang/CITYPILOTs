"""search/astar.py - A* Search (Lab 6). Priority = g + h; re-opens a state when a cheaper g is found; fuel-dominance pruning when the fuel twist is on."""
import heapq
import math
from .heuristics import h_ours
from .problem import SearchNode, SearchResult, expand_node, rebuild_action_list, fuel_dominated



def a_star_search(problem, name="A*", heuristic_function=h_ours, max_stored_states=None, node_limit=None):
    """max_stored_states simulates a memory limit: A* gives up when it has to remember more states than allowed."""
    res = SearchResult(name); tie = 0; start = SearchNode(problem.get_start_state())
    heap, best = [(heuristic_function(problem, start.state), tie, start)], {start.state: 0}
    done = {} if getattr(problem, "fuel_on", False) else None     # fuel dominance (see problem.fuel_dominated): only used when the fuel twist is on
    while heap:
        res.largest_frontier_size = max(res.largest_frontier_size, len(heap))
        _, _, cur = heapq.heappop(heap)
        if cur.path_cost_so_far > best[cur.state]: continue   # outdated entry (state re-opened with a cheaper g)
        if done is not None and fuel_dominated(done, cur): continue
        res.nodes_expanded += 1
        if node_limit and res.nodes_expanded > node_limit: res.states_stored = len(best); return res      # give up (used by the simulator so an infeasible fuel search cannot run for minutes)
        if problem.is_goal(cur.state):
            res.found_solution, res.action_list, res.solution_cost = True, rebuild_action_list(cur), cur.path_cost_so_far
            res.states_stored = len(best); return res
        for child in expand_node(problem, cur):
            if child.path_cost_so_far < best.get(child.state, math.inf):
                best[child.state] = child.path_cost_so_far
                if max_stored_states and len(best) > max_stored_states:
                    res.aborted_memory, res.states_stored = True, len(best); return res
                tie += 1
                heapq.heappush(heap, (child.path_cost_so_far + heuristic_function(problem, child.state), tie, child))
    res.states_stored = len(best)
    return res
