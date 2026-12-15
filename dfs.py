"""search/dfs.py - Depth-First Search (Lab 4). LIFO stack; finds a route fast but not the cheapest one."""
from .problem import SearchNode, SearchResult, expand_node, rebuild_action_list



def depth_first_search(problem, name="DFS"):
    res = SearchResult(name); stack, seen = [SearchNode(problem.get_start_state())], set()
    while stack:
        res.largest_frontier_size = max(res.largest_frontier_size, len(stack)); cur = stack.pop()
        if cur.state in seen: continue
        seen.add(cur.state); res.nodes_expanded += 1
        if problem.is_goal(cur.state):
            res.found_solution, res.action_list, res.solution_cost = True, rebuild_action_list(cur), cur.path_cost_so_far; return res
        for child in expand_node(problem, cur):
            if child.state not in seen: stack.append(child)
    return res
