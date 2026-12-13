"""llm_agent/evaluation.py - Evaluation: direct planner vs LLM agent (without / with validation), success judge and incident classes."""
from algorithms.game import wilson_ci
from .benchmark_requests import REQUESTS
from .langgraph_agent import Context, TOOLS, run_request, tool_fuel_check, tool_plan_route, tool_simulate
from .llm_client import get_llm, public_config, resolve_config


# ------------------------------------------------------------------ evaluation vs the direct planner
def direct_planner(instance, truth, seed=0):
    ctx = Context(instance, seed); args = {k: truth[k] for k in ("algorithm", "first_stop", "order", "avoid_terrain", "twists", "fuel_capacity") if k in truth}
    calls = 1; plan = tool_plan_route(ctx, **args)
    if truth.get("fuel_check") and plan["found"]: tool_fuel_check(ctx); calls += 1
    if truth.get("simulate") is not None and plan["found"]: tool_simulate(ctx, truth["simulate"]); calls += 1
    return plan, calls


def judge(instance, truth, ctx, final, plan_direct):
    """Success = answered, plan args match the request, cost equals the direct (optimal-for-its-algorithm) cost, required tools used, budget answer right."""
    if not final.get("done"): return False, "no final answer"
    a, r = ctx.last_args, ctx.last_result
    if a is None: return False, "never planned"
    for k in ("first_stop", "order", "algorithm", "fuel_capacity"):
        if k in truth and a.get(k) != truth[k]: return False, f"{k} differs from request"
    if set(truth.get("avoid_terrain", [])) - set(a.get("avoid_terrain") or []): return False, "ignored avoid_terrain"
    if set(truth.get("twists", [])) - set(a.get("twists") or []): return False, "ignored twist"
    if truth.get("simulate") is not None and not ctx.sim_done: return False, "did not simulate"
    if truth.get("fuel_check") and not ctx.fuel_done: return False, "did not check fuel"
    if "max_cost" in truth:
        want = bool(plan_direct["found"] and plan_direct["cost"] <= truth["max_cost"]); got = final["answer"].get("within_budget")
        return (got == want), ("budget verdict wrong" if got != want else "ok")
    if plan_direct["found"] != bool(r.found_solution): return False, "feasibility differs"
    if r.found_solution and abs(float(r.solution_cost) - plan_direct["cost"]) > 1e-6: return False, "cost differs from direct planner"
    return True, "ok"


def incs_in(final):
    return any(t.get('rejected') for t in final['trace'])


def classify_incidents(final, ctx, text):
    out = []
    for t in final["trace"]:
        obs = str(t["observation"])
        if t["action"] not in TOOLS: out.append("wrong_tool")
        elif t["action"] in ("simulate", "fuel_check") and ("needs a successful plan_route" in obs): out.append("wrong_tool")
        elif t.get("rejected") and any(k in obs for k in ("not a stop", "algorithm must", "unknown", "unexpected")): out.append("invented_args")
        elif t.get("rejected") and "request" in obs: out.append("ignored_constraint")
        elif obs.startswith("Error") and ("index" in obs or "KeyError" in obs): out.append("invented_args")
    return out


def evaluate_dispatcher(instance, repeats=10, use_real=False, llm_config=None, progress=None, stop=None):
    """Direct planner vs LLM agent without / with the validation layer on all 20 requests.
    use_real=True -> one run per request and condition with the configured real provider (llm_config or environment); progress(i, n, rid) and stop() are optional callbacks."""
    rows, incidents, cond = [], [], {"direct": [0, 0, 0.0], "llm_raw": [0, 0, 0.0], "llm_validated": [0, 0, 0.0]}
    traces, aborted, llm_errors = {}, False, []
    for qi, req in enumerate(REQUESTS):
        if stop is not None and stop(): aborted = True; break
        rid, level, text, truth = req
        if progress: progress(qi, len(REQUESTS), rid)
        plan, dcalls = direct_planner(instance, truth)
        row = {"id": rid, "level": level, "request": text, "direct_cost": plan.get("cost"), "direct_calls": dcalls}
        for label, val in (("llm_raw", False), ("llm_validated", True)):
            ok_n, calls, costs, inc = 0, 0, [], []
            for rep in range(1 if use_real else repeats):
                llm = get_llm(seed=rid * 1000 + rep + (500 if val else 0), config=llm_config)
                ctx, final = run_request(instance, req, llm, val, seed=rep)
                ok, why = judge(instance, truth, ctx, final, plan); ok_n += ok; calls += final["tool_calls"]
                if ctx.last_result is not None and ctx.last_result.found_solution: costs.append(float(ctx.last_result.solution_cost))
                if final.get("llm_error"): llm_errors.append(final["llm_error"])
                inc += classify_incidents(final, ctx, text) + ([] if ok else ["failed:" + why]) + (["llm_error"] if final.get("llm_error") else [])
                if rep < 6 and rid in (5, 11, 14, 17) and (not ok or label == "llm_validated" and incs_in(final) or f"{label}_{rid}" not in traces):
                    if f"{label}_{rid}" not in traces or (not ok and f"{label}_{rid}_fail" not in traces): traces[f"{label}_{rid}" + ("" if ok else "_fail")] = final["trace"]
            n = 1 if use_real else repeats
            row[f"{label}_success"] = ok_n / n; row[f"{label}_calls"] = round(calls / n, 2)
            row[f"{label}_cost"] = round(sum(costs) / len(costs), 2) if costs else None
            row[f"{label}_incidents"] = sorted(set(i for i in inc))
            cond[label][0] += ok_n; cond[label][1] += n; cond[label][2] += calls
            incidents += [(rid, label, i) for i in inc]
        cond["direct"][0] += 1 if plan["found"] or truth.get("max_cost") else 0; cond["direct"][1] += 1; cond["direct"][2] += dcalls
        rows.append(row)
    summary = {}
    for k, (ok, n, calls) in cond.items():
        lo, hi = wilson_ci(ok, n); summary[k] = {"success_rate": round(ok / n, 3), "ci95": [round(lo, 3), round(hi, 3)], "avg_tool_calls": round(calls / n, 2)}
    kinds = {}
    for rid, label, i in incidents:
        if not i.startswith("failed"): kinds.setdefault(label, {}).setdefault(i, 0); kinds[label][i] += 1
    prov = public_config(resolve_config(llm_config)) if use_real else {"provider": "mock"}
    return {"rows": rows, "summary": summary, "incident_counts": kinds, "traces": traces, "mode": "real-llm" if use_real else "simulated-llm", "provider": prov, "aborted": aborted, "llm_errors": sorted(set(llm_errors))[:3]}
