"""ONE command that reproduces every table and figure:   python run_all.py   [--quick] [--real-llm] [--report]
Outputs: results/results.json, results/*.csv|md (tables), results/figures/*.png
The optional PDF report (--report) is NOT part of the default run."""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from experiments.pipeline import run_everything

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--quick", action="store_true", help="fewer scenarios/games (fast smoke run)")
    ap.add_argument("--real-llm", action="store_true", help="use a real provider for Part D (set --provider or OEL_LLM, and the key via OEL_API_KEY)")
    ap.add_argument("--provider", help="gemini | grok | groq | openrouter | cerebras | mistral | github | nvidia | openai | anthropic | ollama | custom")
    ap.add_argument("--model", help="model id (see 'Load models' in the UI)"); ap.add_argument("--base-url", help="for --provider custom / ollama")
    ap.add_argument("--no-report", action="store_true", help="(kept for compatibility; the report is off by default)")
    ap.add_argument("--report", action="store_true", help="also build report/OEL_Report.pdf (needs reportlab)")
    a = ap.parse_args()
    cfg = {k: v for k, v in (("provider", a.provider), ("model", a.model), ("base_url", a.base_url)) if v} if a.real_llm else None
    run_everything(quick=a.quick, use_real_llm=a.real_llm, llm_config=cfg)
    if a.report:
        from report.build_report import build; build()
