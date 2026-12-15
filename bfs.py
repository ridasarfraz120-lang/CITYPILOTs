"""search/bfs.py - Breadth-First Search (Lab 4). FIFO queue; the first goal found has the fewest moves (not always the cheapest cost)."""
from collections import deque
from .problem import SearchNode, SearchResult, expand_node, rebuild_action_list



def breadth_first_search(problem, name="BFS", node_budget=3_000_000):
    res = SearchResult(name); start = SearchNode(problem.get_start_state())
    if problem.is_goal(start.state):
        res.found_solution, res.solution_cost = True, 0; return res
    frontier, seen = deque([start]), {start.state}
    while frontier:
        res.largest_frontier_size = max(res.largest_frontier_size, len(frontier))
        cur = frontier.popleft(); res.nodes_expanded += 1
        if res.nodes_expanded > node_budget: return res
        for child in expand_node(problem, cur):
            if child.state in seen: continue
            if problem.is_goal(child.state):
                res.found_solution, res.action_list, res.solution_cost = True, rebuild_action_list(child), child.path_cost_so_far
                res.states_stored = len(seen); return res
            seen.add(child.state); frontier.append(child)
    return res
