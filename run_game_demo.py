"""Minimax vs Alpha-Beta node counts + 30 games with slip:   python scripts/demos/run_game_demo.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from data.loader import load_instance, stamp
from algorithms.game import RivalGame, RIVAL_TYPE_WEIGHTS, pruning_table, play_many, summarise

inst = load_instance(); print(stamp(inst))
g = RivalGame(inst["game_window_size"], inst["game_parcel_cell"], inst["evaluation_weights"], inst["game_blocked_cells"])
a0, r0 = tuple(inst["game_agent_start"]), tuple(inst["game_rival_start"])
for row in pruning_table(g, a0, r0, inst["rival_depth_limit"]): print(row)
rival = RivalGame(g.window_size, g.parcel_cell, RIVAL_TYPE_WEIGHTS[inst["rival_type"]], g.blocked_cells)
print(summarise(f"{inst['rival_type']} rival, slip {inst['slip_probability']}", *play_many(g, rival, a0, r0, 30, inst["slip_probability"], 1, 3, inst["rival_depth_limit"])))
print(stamp(inst))
