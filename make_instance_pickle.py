"""
Turn YOUR instance data into instance.pkl so the three notebooks can load it.

1. Fill in the values below (copy them from oel_instance.py's output).
2. Run:  python make_instance_pickle.py
3. Put instance.pkl in the same folder as the notebooks and press Run All.

Only load pickles from people you trust (pickle can run code when loaded).
"""
import pickle
import numpy as np

instance = {
    # --- every member's FULL NAME and CMS ID (printed on every output) ---
    "group_members": [("Full Name 1", "CMS_ID_1"), ("Full Name 2", "CMS_ID_2"), ("Full Name 3", "CMS_ID_3")],

    # --- for the SEARCH notebook ---
    "terrain_grid": np.zeros((6, 6), dtype=int),        # replace with the real grid (2-D array of terrain codes)
    "terrain_costs": {0: 1, 1: 2, 2: 5},                # terrain code -> cost of ENTERING that cell
    "blocked_terrain_codes": [3],                       # codes that cannot be entered
    "start_cell": (0, 0),
    "delivery_stops": [(1, 3), (2, 5), (4, 4)],

    # --- for the MINIMAX / ALPHA-BETA notebooks ---
    "rival_type": "chaser",                             # chaser / blocker / interceptor
    "rival_depth_limit": 4,                             # 3 to 6 in the brief
    "slip_probability": 0.2,                            # 0.10 to 0.30 in the brief
    "game_window_size": 7,                              # reduced game on an N x N window
    "game_blocked_cells": [],
    "game_agent_start": (0, 0),
    "game_rival_start": (6, 6),
    "game_parcel_cell": (3, 3),
    "evaluation_weights": {"race_lead": 3.0, "keep_away": 1.0, "progress": 1.0, "mobility": 0.5},
}

with open("instance.pkl", "wb") as file_handle:
    pickle.dump(instance, file_handle)
print("Saved instance.pkl with keys:", sorted(instance))
