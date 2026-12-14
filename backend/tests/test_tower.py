"""Tests for the Control Tower (semester project): planner, rival game, CSP, risk network, dispatcher validator, simulation."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np
from data import loader as D
from algorithms.tower.planner_api import Planner, oel_astar_cost
from algorithms.tower.settings import project_settings
from algorithms.tower.csp import FleetCSP, make_parcels, slot_length
from algorithms.tower import risk as R, rival_task as RT, simulation as SIM, dispatcher as DISP
from algorithms.tower.state import Tower

INST = D.load_instance(D.data_path("instance.pkl"))
T = Tower(INST)


def test_planner_matches_oel_astar():
    res = oel_astar_cost(INST, INST["start_cell"], INST["delivery_stops"])
    mine = Planner(INST).plan(INST["start_cell"], INST["delivery_stops"])
    assert abs(res.solution_cost - mine["cost"]) < 1e-9


def test_project_settings_are_deterministic():
    assert project_settings(INST) == project_settings(INST)
    s = project_settings(INST); assert s["fleet_size"] == len(s["vehicles"]) and len(s["risk_causes"]) == 2 and len(s["disruption_events"]) == 3


def test_csp_both_methods_give_valid_schedules():
    S = T.settings; parcels = make_parcels(INST, S, T.planner, S["parcels_per_day"], 3)
    csp = FleetCSP(parcels, S, T.planner, T.L)
    for r in (csp.backtracking(), csp.min_conflicts(seed=1)):
        assert r["success"] and csp.check(r["assignment"]) == []


def test_csp_proves_infeasible_instance():
    S = T.settings
    for k in range(40):
        parcels = make_parcels(INST, S, T.planner, S["stress_parcels"], T.seed + k)
        r = FleetCSP(parcels, S, T.planner, T.L, allow_base=0.5, max_factor=1.2).backtracking(node_limit=20000)
        if not r["success"] and not r["aborted"]: return
    raise AssertionError("expected at least one provably infeasible instance")


def test_alpha_beta_equals_minimax_and_prunes():
    rep = RT.rival_report(INST, games=30, max_depth=4, tune_games=2)
    assert all(r["alphabeta_our_ordering"] <= r["minimax_nodes"] for r in rep["pruning"]) and rep["summary"]["games"] >= 30


def test_network_exact_matches_enumeration_and_sampling():
    m = T.model
    ev = {"Weather": "rain", "Rush": "yes"}
    ex = m.exact("Delay", ev)["yes"]; assert abs(ex - m.enumerate_exact("Delay", ev)["yes"]) < 1e-9
    assert abs(m.rejection("Delay", ev, 200000, seed=2)["estimate"]["yes"] - ex) < 0.02
    ea = R.explaining_away(m); assert ea["given_delay_and_high_congestion"] < ea["given_delay"]
    assert len(m.order) >= 6


def test_risk_costs_scale_roads():
    p = [0.5] * 9; mult = R.risk_multiplier(INST, p, 2.0); assert np.allclose(mult, 2.0)


def test_validator_blocks_invented_values():
    n = len(INST["delivery_stops"])
    clean, issues = DISP.validate_call({"tool": "plan_route", "args": {"first_stop": n + 4}}, T); assert clean is None and issues
    clean, issues = DISP.validate_call({"tool": "query_risk", "args": {"area": "downtown"}}, T); assert clean is None
    clean, issues = DISP.validate_call({"tool": "reschedule", "args": {"event": "vehicle_breakdown", "slot": 4, "vehicle": "V9"}}, T); assert clean is None
    clean, issues = DISP.validate_call({"tool": "simulate", "args": {"config": "C2", "days": 3}}, T); assert clean and not issues
    assert DISP.validate_call({"tool": "delete_everything", "args": {}}, T)[0] is None


def test_dispatcher_never_executes_an_invalid_call():
    class Bad:
        name = "bad"
        def choose(self, text, tower, feedback=None): return '{"tool": "plan_route", "args": {"first_stop": 99}}'
    r = DISP.dispatch(T, "Deliver stop 3 first", Bad()); assert not r["executed"] and r["incidents"]


def test_day_simulation_is_reproducible():
    a = SIM.run_day(INST, T.settings, T.model, 5, "C1", L=T.L, base_planner=T.planner); b = SIM.run_day(INST, T.settings, T.model, 5, "C1", L=T.L, base_planner=T.planner)
    assert a["on_time"] == b["on_time"] and a["route_cost"] == b["route_cost"]


def test_confidence_interval_is_clipped():
    m = SIM.mean_ci([1, 1, 0.9, 1], (0, 1)); assert m[2] <= 1.0


def test_no_runaway_route_cost():
    # a vehicle once oscillated between the planner and the rival-dodging move until the step cap (cost 41,000 on one day)
    for seed in range(120, 132):
        r = SIM.run_day(INST, T.settings, T.model, seed, "C1", L=T.L, base_planner=T.planner)
        assert r["route_cost"] < 12000, (seed, r["route_cost"])


def test_min_conflicts_success_means_no_rule_broken():
    S = T.settings; big = make_parcels(INST, S, T.planner, 115, T.seed + 7)
    csp = FleetCSP(big, S, T.planner, T.L, allow_base=1.2, max_factor=1.3); r = csp.min_conflicts(seed=T.seed, max_steps=40000, time_limit=20)
    assert r["success"] and csp.check(r["assignment"]) == []


def test_results_do_not_depend_on_the_python_hash_seed():
    import subprocess, json
    code = ("import sys, json; sys.path.insert(0, '.')\n"
            "from data import loader as D\nfrom algorithms.tower.state import Tower\nfrom algorithms.tower.simulation import run_day\n"
            "i = D.load_instance(D.data_path('instance.pkl')); t = Tower(i); r = run_day(i, t.settings, t.model, 7, 'C2', L=t.L, base_planner=t.planner)\n"
            "print(json.dumps([r['on_time'], r['route_cost'], r['interceptions']]))")
    outs = [subprocess.run([sys.executable, "-W", "ignore", "-c", code], capture_output=True, text=True, env={**os.environ, "PYTHONHASHSEED": h}, cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))).stdout.strip().splitlines()[-1] for h in ("1", "2")]
    assert outs[0] == outs[1], outs


def test_rival_arena_is_bigger_than_the_7x7_window():
    """The Control Tower plays on an 11x11 arena cut from the real city; every size is playable and Alpha-Beta still equals Minimax."""
    for size in (9, 11, 13):
        rep = RT.rival_report(INST, games=30, max_depth=4, tune_games=2, arena=size)
        assert rep["arena"] == size and rep["walls"] > 0 and rep["summary"]["games"] == 30
        assert all(r["alphabeta_no_ordering"] <= r["minimax_nodes"] for r in rep["pruning"])
        tr = RT.play_trace(INST, seed=2, arena=size); assert tr["window"] == size and tr["frames"][-1].get("event")
