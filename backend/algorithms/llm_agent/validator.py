"""llm_agent/validator.py - Validation layer: checks every LLM-generated call against the instance BEFORE it runs (schema, invented stops, ignored constraints)."""
import re


# ------------------------------------------------------------------ validation layer (checks LLM output against the instance BEFORE execution)
COVERAGE = [(r"avoid mud", lambda a: "mud" in (a.get("avoid_terrain") or []), "request says 'avoid mud' but avoid_terrain lacks 'mud'"),
            (r"stop (\d) first", lambda a: bool(a.get("first_stop") or a.get("order")), "request names a stop to deliver first but first_stop/order is missing"),
            (r"\bfuel\b", lambda a: "fuel" in (a.get("twists") or []), "request mentions fuel but twists lacks 'fuel'"),
            (r"\bwind\b|headwind|drift", lambda a: "wind_drift" in (a.get("twists") or []), "request mentions wind but twists lacks 'wind_drift'"),
            (r"avoid (?:\w+ and )?ford", lambda a: "ford" in (a.get("avoid_terrain") or []), "request says 'avoid ford' but avoid_terrain lacks 'ford'"),
            (r"rush hour", lambda a: "rush_hour" in (a.get("twists") or []), "request mentions rush hour but twists lacks 'rush_hour'"),
            (r"traffic", lambda a: "traffic" in (a.get("twists") or []), "request mentions traffic but twists lacks 'traffic'")]


def validate_call(ctx, action, args, request):
    from .langgraph_agent import ALGOS, TERRAIN_NAMES, TOOLS, TWISTS        # imported here: langgraph_agent imports this file too
    errs = []
    if action not in TOOLS: return [f"unknown tool '{action}'; allowed: {sorted(TOOLS)}"]
    extra = set(args) - TOOLS[action]
    if extra: errs.append(f"unexpected arguments {sorted(extra)} for {action}")
    n = ctx.n_stops
    if action == "plan_route":
        if args.get("algorithm", "astar") not in ALGOS: errs.append(f"algorithm must be one of {ALGOS}")
        for key in ("first_stop",):
            v = args.get(key)
            if v is not None and not (isinstance(v, int) and 1 <= v <= n): errs.append(f"{key}={v} is not a stop of this instance (valid 1..{n})")
        o = args.get("order") or []
        if any((not isinstance(i, int)) or not 1 <= i <= n for i in o) or len(set(o)) != len(o): errs.append(f"order {o} invalid (unique stops 1..{n})")
        bad = [t for t in (args.get("avoid_terrain") or []) if t not in TERRAIN_NAMES]
        if bad: errs.append(f"unknown terrain {bad}; allowed {sorted(TERRAIN_NAMES)}")
        badt = [t for t in (args.get("twists") or []) if t not in TWISTS]
        if badt: errs.append(f"unknown twist {badt}; allowed {TWISTS}")
        fc = args.get("fuel_capacity")
        if fc is not None and not (isinstance(fc, (int, float)) and 1 <= fc <= 1000): errs.append("fuel_capacity must be in 1..1000")
        low = request.lower()
        for pattern, ok, msg in COVERAGE:                       # request <-> arguments consistency (catches ignored constraints)
            if re.search(pattern, low) and not ok(args): errs.append(msg)
    if action == "twist_check" and args.get("twist", "fuel") not in TWISTS: errs.append(f"unknown twist '{args.get('twist')}'; allowed {TWISTS}")
    if action in ("simulate", "fuel_check", "twist_check") and (ctx.last_result is None or not ctx.last_result.found_solution):
        errs.append(f"{action} needs a successful plan_route first")
    if action == "simulate":
        s = args.get("slip_probability", .2)
        if not isinstance(s, (int, float)) or not 0 <= s <= .6: errs.append("slip_probability must be between 0 and 0.6")
    return errs


# ------------------------------------------------------------------ LLMs
def parse_request(text, n_stops):
    """What a competent reader extracts from the request (used by the simulated LLM as its 'understanding')."""
    t, a = text.lower(), {}
    m = re.search(r"stop (\d)\s+first", t)
    if m: a["first_stop"] = int(m.group(1))
    m = re.search(r"visit stop (\d) then stop (\d)", t)
    if m: a["order"] = [int(m.group(1)), int(m.group(2))]
    av = [n for n in ("mud", "ford") if f"avoid {n}" in t or re.search(rf"avoid (?:\w+ and )?{n}", t)]
    if av: a["avoid_terrain"] = av
    for key, name in (("a*", "astar"), ("ucs", "ucs"), ("bfs", "bfs"), ("greedy", "greedy")):
        if key in t: a["algorithm"] = name
    tw = [k for k, w in (("fuel", "fuel"), ("wind_drift", "wind"), ("rush_hour", "rush hour"), ("traffic", "traffic")) if w in t]
    if tw: a["twists"] = tw
    m = re.search(r"fuel capacity of (\d+)", t)
    if m: a["fuel_capacity"] = int(m.group(1))
    m = re.search(r"slip probability (0?\.\d+)", t)
    return {"plan": a, "simulate": float(m.group(1)) if m else None, "fuel_check": "check the fuel" in t or "fuel is enough" in t or "enough" in t and "fuel" in t,
            "budget": (int(re.search(r"budget of (\d+)", t).group(1)) if re.search(r"budget of (\d+)", t) else None)}
