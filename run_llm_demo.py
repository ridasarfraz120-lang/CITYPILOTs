"""LangGraph dispatcher on one request:   python scripts/demos/run_llm_demo.py "Deliver stop 3 first and avoid mud." [--no-validation]"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
from data.loader import load_instance, stamp
from algorithms.llm_agent import get_llm, run_request

ap = argparse.ArgumentParser(); ap.add_argument("request", nargs="?", default="Deliver stop 3 first, avoid mud, and use A*."); ap.add_argument("--no-validation", action="store_true"); a = ap.parse_args()
inst = load_instance(); print(stamp(inst))
ctx, final = run_request(inst, (0, 3, a.request, {}), get_llm(seed=1), use_validation=not a.no_validation)
for t in final["trace"]: print(f"Thought: {t['thought']}\nAction: {t['action']} {t['args']}\nObservation: {str(t['observation'])[:200]}\n")
print("answer:", final.get("answer"), "| tool calls:", final["tool_calls"]); print(stamp(inst))
