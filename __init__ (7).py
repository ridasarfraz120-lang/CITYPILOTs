"""world/ - Part A - World model and agent formalisation (Labs 1 and 3)

  costmap.py            NumPy world model (Lab 1): the cost map built with ONE vectorised table lookup, the same thing with pure-Python loops, and the speed-up benchmark.
  terrain.py            the terrain codes (road, grass, mud, blocked, FORD) in one place.
  (the PEAS description now lives in llm_agent/peas.py)
"""
from .costmap import build_cost_map_vectorised, build_cost_map_loop, benchmark_cost_map
from .terrain import ROAD, GRASS, MUD, BLOCKED, FORD, TERRAIN_NAMES, CODE_NAME, OFFICIAL_TO_CODE, DEFAULT_COSTS
