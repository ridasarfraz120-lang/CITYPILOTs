"""api/core.py - State and helpers shared by the route modules: the current instance, problem building, JSON conversion, the worker pool.
"""
import os
import numpy as np
from data import loader as D


STATE = {"inst": None, "name": None}


def current():
    if STATE["inst"] is None:
        path = D.data_path("instance.pkl") if os.path.exists(D.data_path("instance.pkl")) else D.data_path("instance_city.pkl")      # the OFFICIAL instance is the default
        STATE["inst"], STATE["name"] = D.load_instance(path), os.path.basename(path)
    return STATE["inst"]


def to_py(o):
    if isinstance(o, np.ndarray): return o.tolist()
    if isinstance(o, np.integer): return int(o)
    if isinstance(o, np.floating): return float(o)
    if isinstance(o, dict): return {str(k): to_py(v) for k, v in o.items()}
    if isinstance(o, (list, tuple, set, frozenset)): return [to_py(v) for v in o]
    return o
