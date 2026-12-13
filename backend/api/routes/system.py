"""api/routes/system.py - Service root, health check, world description and saved results.
"""
import json, os
from fastapi import APIRouter
from data import loader as D
from algorithms import llm_agent as L
from ..core import STATE, current, to_py

router = APIRouter()


@router.get("/api/results")
def results():
    path = os.path.join(D.ROOT, "results", "results.json")
    return json.load(open(path)) if os.path.exists(path) else {"error": "run python run_all.py first"}


@router.get("/")
def root():
    return {"service": "CityPilot API", "docs": "/docs", "health": "/api/health", "group": "/api/group"}


def _tower_ready():
    try:
        from algorithms.tower import state
        return bool(state._TOWERS)
    except Exception:
        return False


@router.get("/api/ping")
def ping():
    """Tiny answer used by the website to measure latency and to wake the server."""
    return {"ok": True, "app": "citypilot"}

@router.get("/api/health")
def health():
    return {"ok": True, "instance": STATE["name"], "llm": os.environ.get("OEL_LLM", "mock").lower(), "group_source": D.group_source()[0], "tower_ready": _tower_ready()}


@router.get("/api/world")
def world_info():
    """Part A for the UI: vectorised cost map benchmark, PEAS, environment classification, agent type."""
    from algorithms import world as W
    inst = current()
    return to_py({"benchmark": W.benchmark_cost_map(inst, repeats=30), "peas": L.peas(inst), "env": L.environment_classification(inst), "agent_type": L.AGENT_TYPE, "stamp": D.stamp(inst)})
