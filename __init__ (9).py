"""search/ - Part B - Search algorithms written from scratch. ONE FILE PER ALGORITHM, each with its own loop.

  problem.py            The delivery problem (state, successors, goal test, twists) + SearchNode / SearchResult / measure + fuel_dominated pruning helper.
  heuristics.py         The heuristics (ours, nearest, farthest, MST ...) and the consistency test.
  bfs.py                Breadth-First Search          (Lab 4)
  dfs.py                Depth-First Search            (Lab 4)
  ucs.py                Uniform-Cost Search           (Lab 4)
  dls.py                Depth-Limited Search          (Lab 5)
  ids.py                Iterative-Deepening Search    (Lab 5)
  greedy.py             Greedy Best-First Search      (Lab 6)
  astar.py              A* Search                     (Lab 6)
  runner.py             Registry ALGORITHMS + run_algorithm / plan_with (what the API, UI and experiments call).
  slip_simulation.py    Executes a plan in the world with slips and replans after every slip.
"""
from .problem import CUTOFF, DeliveryProblem, SearchNode, rebuild_action_list, expand_node, SearchResult, measure, cells_visited_by_plan, fuel_dominated
from .bfs import breadth_first_search
from .dfs import depth_first_search
from .ucs import uniform_cost_search
from .dls import depth_limited_search
from .ids import iterative_deepening_search
from .heuristics import remaining_stops, manhattan, mst_length, h_nearest, h_farthest, h_mst_with_agent, h_ours, h_ours_no_entry, h_ours_unscaled, h_inadmissible, HEURISTICS, count_consistency_violations
from .greedy import greedy_best_first_search
from .astar import a_star_search
from .runner import ALGORITHMS, run_algorithm, plan_with
from .slip_simulation import simulate_execution
