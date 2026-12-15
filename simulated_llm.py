"""llm_agent/simulated_llm.py - The offline stand-in for an LLM (seeded error model). Used only when OEL_LLM=mock (tests / offline demos); the app itself uses a real LLM."""
import random
from .validator import parse_request


class SimulatedLLM:
    """Seeded stand-in for an LLM: understands the request (regex) but makes the typical dispatcher mistakes with a probability that
    grows with request difficulty; it repairs them when told what is wrong. Replace with a real model via OEL_LLM for real numbers."""
    def __init__(self, seed=0):
        self.rng = random.Random(seed)

    def start(self, level, text, n_stops):
        self.level, self.text, self.n, self.intent, self.stage, self.injected, self.last = level, text, n_stops, parse_request(text, n_stops), 0, False, None

    def _corrupt(self, args):
        kind = self.rng.choice(["wrong_tool", "invented_arg", "ignored_constraint"])
        if kind == "wrong_tool": return "simulate", {"slip_probability": 0.2}, kind
        if kind == "invented_arg":
            bad = dict(args)
            if self.rng.random() < .5: bad["first_stop"] = self.n + 4
            else: bad["algorithm"] = "dijkstra"
            return "plan_route", bad, kind
        weak = {k: v for k, v in args.items() if k not in ("avoid_terrain", "first_stop", "order", "twists")}
        return "plan_route", weak, kind                                        # silently drops constraints

    def next(self, trace, feedback):
        thought_prefix = "I read the request and choose the next tool."
        last_obs = trace[-1]["observation"] if trace else None
        errored = bool(feedback) or (isinstance(last_obs, str) and last_obs.startswith("Error"))
        has_plan = any(t["action"] == "plan_route" and isinstance(t.get("data"), dict) for t in trace)
        if errored and not has_plan:                                            # recovery after a bad call
            if self.rng.random() < (.85 if feedback else .45):
                self.stage = 1; self.last = {"thought": "The tool/validator says my last call was wrong; I fix the arguments.", "action": "plan_route", "args": dict(self.intent["plan"])}
            return self.last                                                      # otherwise it repeats the same mistake
        if self.stage == 0:
            args = dict(self.intent["plan"]); p_err = min(.75, .06 + .075 * self.level)
            if not self.injected and not errored and self.rng.random() < p_err:
                self.injected = True; action, bad, _ = self._corrupt(args)
                if action == "plan_route": self.stage = 1
                self.last = {"thought": thought_prefix, "action": action, "args": bad}; return self.last
            self.stage = 1
            self.last = None
            return {"thought": "First I need a route, so I call plan_route with the constraints from the request.", "action": "plan_route", "args": args}
        plan_obs = next((t["data"] for t in reversed(trace) if t["action"] == "plan_route" and isinstance(t.get("data"), dict)), None)
        if self.stage == 1 and self.intent["fuel_check"]:
            self.stage = 2; return {"thought": "The request asks about fuel, so I verify it with the twist tool.", "action": "fuel_check", "args": {}}
        if self.stage <= 2 and self.intent["simulate"] is not None and not any(t["action"] == "simulate" and not str(t["observation"]).startswith("Error") for t in trace):
            self.stage = 3; return {"thought": "The request wants the delivery simulated with slips.", "action": "simulate", "args": {"slip_probability": self.intent["simulate"]}}
        budget = self.intent["budget"] if self.intent["budget"] is not None else (5 if "budget of 5" in self.text.lower() else None)
        within = None if budget is None or not plan_obs or not plan_obs.get("found") else plan_obs["cost"] <= budget
        return {"thought": "I have what I need; I report the result.", "action": "final_answer", "args": {"summary": "done", "within_budget": within}}
