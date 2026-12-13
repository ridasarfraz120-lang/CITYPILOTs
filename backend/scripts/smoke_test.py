"""Smoke test for a running backend (local or deployed).

    python scripts/smoke_test.py https://YOUR-APP.up.railway.app
    python scripts/smoke_test.py https://YOUR-APP.up.railway.app --origin https://YOUR-UI.vercel.app   # also checks CORS
    python scripts/smoke_test.py http://127.0.0.1:8000 --auth user:password                           # if OEL_BASIC_AUTH is set
Exit code 0 = everything passed.
"""
import argparse, base64, sys, time
import httpx

ap = argparse.ArgumentParser(); ap.add_argument("base", nargs="?", default="http://127.0.0.1:8000"); ap.add_argument("--origin"); ap.add_argument("--auth"); a = ap.parse_args()
base = a.base.rstrip("/"); headers = {}
if a.auth: headers["Authorization"] = "Basic " + base64.b64encode(a.auth.encode()).decode()
client = httpx.Client(timeout=120, headers=headers, follow_redirects=True); results = []


def check(name, fn):
    t = time.time()
    try:
        info = fn(); ok = True
    except Exception as e:
        info = str(e)[:160]; ok = False
    results.append(ok); print(f"{'PASS' if ok else 'FAIL'}  {name:<46} {time.time() - t:5.1f}s  {info if info else ''}")


def get(path): r = client.get(base + path); r.raise_for_status(); return r.json()
def post(path, body): r = client.post(base + path, json=body); r.raise_for_status(); return r.json()


def health():
    d = get("/api/health"); assert d["ok"]; return f"instance={d['instance']} tower_ready={d.get('tower_ready')} group={d.get('group_source')}"
def instance():
    d = get("/api/instance"); assert d["rows"] >= 8 and d["stops"]; return f"{d['rows']}x{d['cols']} grid, {len(d['stops'])} stops, stamp: {d['stamp'][:60]}"
def requests20():
    d = get("/api/requests"); n = len(d["requests"] if isinstance(d, dict) else d); assert n == 20, f"{n} requests"; return "20 saved LLM requests"
def plan():
    d = post("/api/plan", {"algorithm": "astar", "heuristic": "ours", "twists": []}); assert d.get("found", d.get("solution_cost") is not None); return f"A* cost {d.get('cost', d.get('solution_cost'))}"
def tower_overview():
    d = get("/api/tower/overview"); assert d["settings"]["fleet_size"] >= 3 and d["stamp"]; return f"fleet {d['settings']['fleet_size']}, {d['settings']['time_slots']} slots, source: {d['settings'].get('source')}"
def rival():
    d = get("/api/tower/rival/report?games=30"); assert d["summary"]["games"] >= 30; return f"{d['summary']['games']} games, win {d['summary']['win_rate']}"
def risk():
    d = get("/api/tower/risk/model"); assert len(d["graph"]["nodes"]) >= 6 and d["queries"]; return f"{len(d['graph']['nodes'])} nodes, {len(d['queries'])} queries"
def day():
    d = post("/api/tower/day", {"config": "C2", "seed": 100, "events": True}); assert d["parcels"] > 0; return f"on-time {d['on_time_rate']:.0%}, cost {d['route_cost']}"
def dispatch():
    d = post("/api/tower/dispatch", {"text": "Is the east corridor risky right now?"}); assert d["executed"], d["answer"]; return d["answer"][:70]
def cors():
    r = client.options(base + "/api/health", headers={"Origin": a.origin, "Access-Control-Request-Method": "GET"}); allow = r.headers.get("access-control-allow-origin")
    assert allow in ("*", a.origin), f"allow-origin = {allow!r}: set OEL_CORS_ORIGINS={a.origin} on the backend"; return f"allow-origin {allow}"


print(f"Smoke test of {base}")
for name, fn in (("health", health), ("instance", instance), ("20 LLM requests", requests20), ("planner (A*)", plan), ("tower overview (risk network learned)", tower_overview), ("tower rival report", rival), ("tower risk model (pgmpy)", risk), ("tower one simulated day", day), ("tower dispatcher request", dispatch)) + ((("CORS for " + a.origin, cors),) if a.origin else ()):
    check(name, fn)
print(f"\n{sum(results)} of {len(results)} checks passed"); sys.exit(0 if all(results) else 1)
