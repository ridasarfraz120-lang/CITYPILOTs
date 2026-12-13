"""search/runner.py - Registry of algorithms and the two entry points the API, UI and experiments call: run_algorithm and plan_with."""
from .bfs import breadth_first_search
from .dfs import depth_first_search
from .ucs import uniform_cost_search
from .dls import depth_limited_search
from .ids import iterative_deepening_search
from .greedy import greedy_best_first_search
from .astar import a_star_search
from .heuristics import HEURISTICS
from .problem import measure


ALGORITHMS = {"bfs": breadth_first_search, "dfs": depth_first_search, "ucs": uniform_cost_search, "dls": depth_limited_search,
              "ids": iterative_deepening_search, "greedy": greedy_best_first_search, "astar": a_star_search}


def run_algorithm(problem, algorithm="astar", heuristic="ours", **opts):
    fn = ALGORITHMS[algorithm]
    if algorithm in ("greedy", "astar"):
        opts["heuristic_function"] = HEURISTICS[heuristic]
    return measure(fn, problem, algorithm.upper() if algorithm != "astar" else "A*", **opts)


# ------------------------------------------------------------------ used by slip_simulation.py for every (re)plan
def plan_with(problem, algorithm="astar", heuristic="ours", node_limit=None):
    """Run one planner (no memory tracing) - used by the simulator for every (re)plan."""
    if algorithm == "astar": return a_star_search(problem, "A*", heuristic_function=HEURISTICS[heuristic], node_limit=node_limit)
    if algorithm == "greedy": return greedy_best_first_search(problem, "Greedy", heuristic_function=HEURISTICS[heuristic])
    if algorithm == "bfs": return breadth_first_search(problem)
    return uniform_cost_search(problem)
