"""Run all search algorithms on the instance:   python scripts/demos/run_search_demo.py [--twists fuel rush_hour traffic] [--city]"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from data.loader import load_instance, data_path, stamp
from algorithms.search import DeliveryProblem, run_algorithm

ap = argparse.ArgumentParser(); ap.add_argument("--city", action="store_true", help="use data/instance_city.pkl instead of data/instance.pkl")
ap.add_argument("--twists", nargs="*", default=[]); a = ap.parse_args()
inst = load_instance(data_path("instance_city.pkl") if a.city else None); print(stamp(inst)); problem = DeliveryProblem(inst, twists=a.twists)
print(f"{'algorithm':16}{'cost':>8}{'nodes':>10}{'ms':>10}{'KB':>10}")
for name, kw in (("bfs", {}), ("ucs", {}), ("greedy", {}), ("astar", {}), ("ids", {"maximum_depth": 30}), ("dls", {"depth_limit": 25})):
    if name in ("ids", "dls") and (a.city or a.twists): continue          # exponential on big instances
    r = run_algorithm(problem, name, "ours", **kw)
    print(f"{r.algorithm_name:16}{str(r.solution_cost):>8}{r.nodes_expanded:>10}{r.runtime_seconds*1000:>10.1f}{r.peak_memory_kilobytes:>10.0f}")
print("\n" + stamp(inst))
