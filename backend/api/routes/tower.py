"""api/routes/tower.py - Smart City Delivery Control Tower (semester project): rival, CSP, risk, simulation, LLM dispatcher."""
import threading, time
from fastapi import APIRouter
from pydantic import BaseModel
from data import loader as D
from algorithms.tower import settings as TS
from algorithms.tower.state import get_tower
from algorithms.tower import csp as C, risk as R, rival_task as RT, simulation as SIM, dispatcher as DISP
from algorithms.tower.csp import FleetCSP, make_parcels
from ..schemas import LLMConfig
from ..core import current, to_py

router = APIRouter()
_CACHE = {}
_JOB = {"state": "idle", "i": 0, "n": 0, "result": None, "error": None}


def tower():
    return get_tower(current())


def stamped(data):
    return to_py({**data, "stamp": D.stamp(current())})


def cached(key, fn):
    k = (get_key(), key)
    if k not in _CACHE: _CACHE[k] = fn()
    return _CACHE[k]


def get_key():
    from algorithms.tower.state import tower_key
    return tower_key(current())


class SituationReq(BaseModel):
    slot: int | None = None
    weather: str | None = None


class CspReq(BaseModel):
    instance: str = "daily"
    method: str = "backtracking"
    seed: int = 0


class RiskQueryReq(BaseModel):
    query: str = "Delay"
    evidence: dict = {}
    samples: int = 0


class DayReq(BaseModel):
    config: str = "C2"
    seed: int = 100
    events: bool = True


class CompareReq(BaseModel):
    days: int = 10
    events: bool = True


class DispatchReq(BaseModel):
    text: str
    llm: LLMConfig | None = None


class SuiteReq(BaseModel):
    llm: LLMConfig | None = None
    requests: list[str] | None = None


@router.get("/api/tower/overview")
def overview():
    return stamped(tower().overview())


@router.post("/api/tower/reset")
def reset():
    t = tower(); t.reset(); return stamped({"ok": True})


@router.post("/api/tower/situation")
def situation(req: SituationReq):
    return stamped(tower().set_situation(req.slot, req.weather))


@router.get("/api/tower/schedule")
def schedule():
    return stamped(tower().schedule())


# ---------------- Task 1 ----------------
@router.get("/api/tower/rival/report")
def rival_report(games: int = 40, arena: int = RT.DEFAULT_ARENA):
    inst = current()
    return stamped(cached(("rival", games, arena), lambda: RT.rival_report(inst, games=max(30, min(100, games)), max_depth=6, arena=arena)))


@router.get("/api/tower/rival/trace")
def rival_trace(seed: int = 1, slip: float | None = None, arena: int = RT.DEFAULT_ARENA):
    return stamped(RT.play_trace(current(), seed=seed, slip=slip, arena=arena))


# ---------------- Task 2 ----------------
def _csp_instances(t):
    S = t.settings
    daily = make_parcels(t.inst, S, t.planner, S["parcels_per_day"], t.seed)
    seed = t.seed
    for k in range(20):                                           # first seed whose stress instance has a solution
        stress = make_parcels(t.inst, S, t.planner, S["stress_parcels"], t.seed + k)
        c = FleetCSP(stress, S, t.planner, t.L, allow_base=0.9, max_factor=1.3)
        if c.backtracking(node_limit=20000, time_limit=5)["success"]: seed = t.seed + k; break
    return daily, stress, seed


@router.get("/api/tower/csp/compare")
def csp_compare():
    t = tower()

    def build():
        S = t.settings; daily, stress, seed = _csp_instances(t); rows = []
        for name, parcels, kw in (("daily", daily, {}), ("stress", stress, {"allow_base": 0.9, "max_factor": 1.3})):
            for method in ("backtracking", "min-conflicts"):
                csp = FleetCSP(parcels, S, t.planner, t.L, **kw)
                r = csp.backtracking(node_limit=200000, time_limit=15) if method == "backtracking" else csp.min_conflicts(seed=t.seed, max_steps=40000, time_limit=15)
                rows.append({"instance": name, "parcels": len(parcels), "method": method, "success": r["success"], "assignments_tried": r["assignments_tried"], "seconds": r["seconds"], "problems": len(csp.check(r["assignment"])) if r["success"] else None})
        for k in range(40):                                      # an over-constrained day: backtracking proves it has no solution
            tight = make_parcels(t.inst, S, t.planner, S["stress_parcels"], t.seed + k)
            probe = FleetCSP(tight, S, t.planner, t.L, allow_base=0.5, max_factor=1.2).backtracking(node_limit=20000, time_limit=5)
            if not probe["success"] and not probe["aborted"]: break
        for method in ("backtracking", "min-conflicts"):
            csp = FleetCSP(tight, S, t.planner, t.L, allow_base=0.5, max_factor=1.2)
            r = csp.backtracking(node_limit=200000, time_limit=10) if method == "backtracking" else csp.min_conflicts(seed=t.seed, max_steps=8000, time_limit=10)
            rows.append({"instance": "over-constrained (no solution)", "parcels": len(tight), "method": method, "success": r["success"], "assignments_tried": r["assignments_tried"], "seconds": r["seconds"], "problems": None,
                         "note": "proved infeasible" if (method == "backtracking" and not r["success"] and not r["aborted"]) else "gave up at its step limit" if not r["success"] else "found a solution"})
        big = make_parcels(t.inst, S, t.planner, 115, t.seed + 7)
        for method in ("backtracking", "min-conflicts"):
            csp = FleetCSP(big, S, t.planner, t.L, allow_base=1.2, max_factor=1.3)
            r = csp.backtracking(node_limit=400000, time_limit=10) if method == "backtracking" else csp.min_conflicts(seed=t.seed, max_steps=40000, time_limit=10)
            rows.append({"instance": "scaling test (115 parcels)", "parcels": 115, "method": method, "success": r["success"], "assignments_tried": r["assignments_tried"], "seconds": r["seconds"], "problems": len(csp.check(r["assignment"])) if r["success"] else None,
                         "note": "" if r["success"] else ("hit the time limit" if r["aborted"] else "no solution")})
        return {"rows": rows, "constraints": C.constraint_table(S, "fuel"), "slot_length": t.L, "max_per_vehicle": FleetCSP(daily, S, t.planner, t.L).max_per}
    return stamped(cached("csp", build))


@router.post("/api/tower/csp/solve")
def csp_solve(req: CspReq):
    t = tower(); S = t.settings
    daily, stress, seed = _csp_instances(t)
    parcels, kw = (daily, {}) if req.instance == "daily" else (stress, {"allow_base": 0.9, "max_factor": 1.3})
    csp = FleetCSP(parcels, S, t.planner, t.L, **kw)
    r = csp.backtracking(node_limit=200000, time_limit=15) if req.method == "backtracking" else csp.min_conflicts(seed=req.seed, time_limit=15)
    return stamped({"method": r["method"], "success": r["success"], "assignments_tried": r["assignments_tried"], "seconds": r["seconds"], "rows": C.schedule_rows(csp, r["assignment"]) if r["assignment"] else [],
                    "problems": csp.check(r["assignment"]) if r["success"] else ["no complete schedule found"], "parcels": parcels, "vehicles": S["vehicles"], "slots": S["time_slots"], "L": t.L, "instance": req.instance})


# ---------------- Task 3 ----------------
@router.get("/api/tower/risk/model")
def risk_model():
    t = tower(); m = t.model

    def build():
        return {"graph": m.graph(), "tables": m.cpt_tables(), "records": m.n_records, "queries": [
                    {"label": lab, "answer": m.exact(q, ev), "state": st} for lab, q, ev, st in R.standard_queries(m)],
                "explaining_away": R.explaining_away(m), "sampling": R.sampling_vs_exact(m, repeats=12), "lambda": t.settings["risk_factor"], "causes": t.settings["risk_causes"],
                "route_change": t.route_change_example()}
    return stamped(cached("risk", build))


@router.post("/api/tower/risk/query")
def risk_query(req: RiskQueryReq):
    m = tower().model
    try:
        out = {"exact": m.exact(req.query, req.evidence)}
        if req.samples > 0: out["rejection"] = m.rejection(req.query, req.evidence, min(req.samples, 500000), seed=3)
    except Exception as e:
        return {"error": f"could not answer: {e}"}
    return stamped(out)


@router.get("/api/tower/risk/map")
def risk_map():
    t = tower(); return stamped({"situation": t.situation(), "lambda": t.settings["risk_factor"]})


# ---------------- Task 4 ----------------
@router.post("/api/tower/day")
def run_one_day(req: DayReq):
    t = tower(); cfg = req.config if req.config in SIM.CONFIGS else "C2"
    r = SIM.run_day(t.inst, t.settings, t.model, req.seed, cfg, events=req.events, record=True, L=t.L, base_planner=t.planner)
    return stamped(r)


def _compare_job(days, events):
    t = tower()
    try:
        _JOB.update(state="running", i=0, n=days * 3, result=None, error=None); t0 = time.time()
        res = SIM.compare(t.inst, t.settings, t.model, days=days, seed=100, events=events, progress=lambda d, c: _JOB.update(i=_JOB["i"] + 1))
        res["seconds"] = round(time.time() - t0, 1); res["stamp"] = D.stamp(t.inst); _JOB.update(state="done", result=to_py(res))
        _CACHE[(get_key(), "compare")] = res
    except Exception as e:
        _JOB.update(state="error", error=str(e))


@router.post("/api/tower/compare/start")
def compare_start(req: CompareReq):
    if _JOB["state"] == "running": return {"state": "running"}
    threading.Thread(target=_compare_job, args=(max(10, min(30, req.days)), req.events), daemon=True).start()
    return {"state": "started"}


@router.get("/api/tower/compare/status")
def compare_status():
    k = (get_key(), "compare")
    if _JOB["state"] == "idle" and k in _CACHE: return {"state": "done", "i": 0, "n": 0, "result": to_py({**_CACHE[k], "stamp": D.stamp(current())})}
    return {k2: _JOB[k2] for k2 in ("state", "i", "n", "result", "error")}


def _llm(cfg):
    return DISP.get_llm(cfg.model_dump() if cfg else None, seed=sum(int(c) for _, c in current()["group_members"]))


@router.post("/api/tower/dispatch")
def dispatch(req: DispatchReq):
    try: llm = _llm(req.llm)
    except Exception as e: return {"error": str(e)}
    return stamped(DISP.dispatch(tower(), req.text, llm))


@router.get("/api/tower/dispatch/requests")
def dispatch_requests():
    return {"requests": [{"text": t, "expected_tool": g} for t, g in DISP.TEST_REQUESTS], "tools": DISP.tool_specs(tower())}


@router.post("/api/tower/dispatch/suite")
def dispatch_suite(req: SuiteReq):
    try: llm = _llm(req.llm)
    except Exception as e: return {"error": str(e)}
    t = tower(); t.reset()
    return stamped(DISP.run_suite(t, llm))
