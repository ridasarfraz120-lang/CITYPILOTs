"""search/dls.py - Depth-Limited Search (Lab 5). DFS that stops at a depth limit; the loop check is on the CURRENT PATH only, so memory stays O(depth)."""
from .problem import CUTOFF, SearchNode, SearchResult, expand_node, rebuild_action_list



def depth_limited_search(problem, name="DLS", depth_limit=10, node_budget=2_000_000):
    res = SearchResult(name); on_path = set()               # loop check on the CURRENT path only -> O(depth) memory

    def explore(node):
        if problem.is_goal(node.state): return node
        if node.depth >= depth_limit or res.nodes_expanded >= node_budget: return CUTOFF
        res.nodes_expanded += 1; on_path.add(node.state); hit = False
        for child in expand_node(problem, node):
            if child.state in on_path: continue
            out = explore(child)
            if isinstance(out, str): hit = True
            elif out is not None:
                on_path.discard(node.state); return out
        on_path.discard(node.state)
        return CUTOFF if hit else None

    out = explore(SearchNode(problem.get_start_state()))
    res.dls_outcome = "cutoff" if isinstance(out, str) else ("failure" if out is None else "solution")
    if out is not None and not isinstance(out, str):
        res.found_solution, res.action_list, res.solution_cost = True, rebuild_action_list(out), out.path_cost_so_far
    res.largest_frontier_size = depth_limit
    return res
