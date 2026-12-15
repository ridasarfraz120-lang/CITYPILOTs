"""data/loader.py - load the instance pickle, print the names + CMS-ID stamp, twist switches.

The official instance comes from the instructor's oel_instance.py -> data/instance.pkl (keys: see data/make_instance_pickle.py).
The realistic generated city lives in map/city_generator.py and is saved as data/instance_city.pkl.
"""
import json, os, pickle, re
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))          # = the backend/ folder


def load_dotenv(path=None):
    """Tiny .env reader (no extra package): KEY=value lines of backend/.env. Real environment variables always win."""
    path = path or os.path.join(ROOT, ".env")
    if not os.path.exists(path): return
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line: continue
        k, v = line.split("=", 1); v = v.split(" #")[0].strip().strip('"').strip("'")
        if k.strip() and k.strip() not in os.environ and v != "": os.environ[k.strip()] = v


load_dotenv()

# ------------------------------------------------------------------ group (names + CMS IDs) - editable at run time
GROUP_FILE = os.path.join(ROOT, "data", "group.json")
_RUNTIME_GROUP = {"members": None}          # set by the API / UI while the server runs


def parse_group(text):
    """'Ali Khan:123456;Sara Ahmed:234567'  or  JSON [{"name":..,"cms":..}]  ->  [(name, cms), ...]"""
    text = (text or "").strip()
    if not text: return []
    if text.startswith("["):
        return [(str(m.get("name", "")).strip(), str(m.get("cms", m.get("id", ""))).strip()) for m in json.loads(text)]
    out = []
    for part in re.split(r"[;\n]", text):
        if ":" in part: n, i = part.rsplit(":", 1); out.append((n.strip(), i.strip()))
    return out


def validate_group(members, strict=False):
    """Returns a list of problems (empty list = valid). strict: 3 or 4 members as the OEL brief requires."""
    errs, seen = [], set()
    if strict and not 3 <= len(members) <= 4: errs.append(f"the OEL needs 3 or 4 members (you gave {len(members)})")
    if not strict and not 1 <= len(members) <= 4: errs.append(f"1 to 4 members are allowed (you gave {len(members)})")
    for k, (n, i) in enumerate(members, 1):
        if len(n.strip()) < 3 or not re.search(r"[A-Za-z]", n): errs.append(f"member {k}: enter the full name")
        if not re.fullmatch(r"[0-9]{4,12}", i.strip()): errs.append(f"member {k}: the CMS ID must be 4-12 digits")
        if i.strip() in seen: errs.append(f"member {k}: duplicate CMS ID {i}")
        seen.add(i.strip())
    return errs


def group_source():
    """Where the current group comes from: runtime (UI) > env OEL_GROUP > group.json > the pickle itself."""
    if _RUNTIME_GROUP["members"]: return "runtime", [tuple(m) for m in _RUNTIME_GROUP["members"]]
    env = parse_group(os.environ.get("OEL_GROUP", ""))
    if env: return "env", env
    if os.path.exists(GROUP_FILE):
        try:
            g = parse_group(open(GROUP_FILE, encoding="utf-8").read())
            if g: return "file", g
        except Exception: pass
    return "pickle", None


def set_group(members, persist=True):
    """Use these members everywhere (stamp, seeds, tables). persist=True also writes group.json."""
    members = [(n.strip(), str(i).strip()) for n, i in members]
    _RUNTIME_GROUP["members"] = members
    if persist:
        with open(GROUP_FILE, "w", encoding="utf-8") as fh: json.dump([{"name": n, "cms": i} for n, i in members], fh, indent=2)
    return members


def clear_group():
    _RUNTIME_GROUP["members"] = None
    if os.path.exists(GROUP_FILE): os.remove(GROUP_FILE)


def apply_group(inst):
    src, g = group_source()
    if g: inst["group_members"] = g
    return inst


def data_path(name):
    return os.path.join(ROOT, "data", name)


def load_instance(path=None):
    path = path or data_path("instance.pkl")
    with open(path, "rb") as fh:          # only load pickles from people you trust
        inst = pickle.load(fh)
    if "twists" not in inst:
        inst["twists"] = default_twists(np.array(inst["terrain_grid"]), inst)
    else:                                                   # older pickles: add any twist block they do not have yet (e.g. wind_drift)
        base = default_twists(np.array(inst["terrain_grid"]), inst)
        for k, v in base.items(): inst["twists"].setdefault(k, v)
    apply_group(inst)
    return inst


def save_instance(inst, path):
    with open(path, "wb") as fh:
        pickle.dump(inst, fh)


ALL_TWISTS = ["fuel", "wind_drift", "rush_hour", "traffic"]      # assigned: fuel + wind_drift (official instance) | rush_hour is kept as an optional switch | traffic = our own third twist
WIND_DIRS = ["UP", "RIGHT", "DOWN", "LEFT"]                    # the wind BLOWS towards this direction


def stamp(inst):
    """One line with every member's full name and CMS ID (printed on every output)."""
    return " | ".join(f"{n} ({i})" for n, i in inst["group_members"])


def seed_from_ids(inst):
    return sum(int("".join(ch for ch in str(i) if ch.isdigit()) or 0) for _, i in inst["group_members"])


# ------------------------------------------------------------------ twists
def default_twists(grid, inst):
    """Twist switches.  EDIT 'enabled' to match the two twists oel_instance.py assigned to you (+ your third)."""
    rows, cols = grid.shape
    blocked = inst.get("blocked_terrain_codes", [3])
    free = [(r, c) for r in range(rows) for c in range(cols) if int(grid[r, c]) not in blocked]
    rng = np.random.default_rng(seed_from_ids(inst) + 7)
    k = max(2, rows * cols // 40)
    stations = [free[i] for i in rng.choice(len(free), size=min(k, len(free)), replace=False)]
    base = {
        "enabled": [],                                         # e.g. ["fuel", "rush_hour"]  (+ "traffic" as the 3rd twist)
        "fuel": {"capacity": 4 * (rows + cols), "stations": stations},
        "rush_hour": {"period": 12, "rush_length": 4, "road_multiplier": 2},
        "traffic": {"extra_cost": np.zeros((rows, cols), dtype=int).tolist()},
        # twist 2 (assigned to the official instance): wind drift.  The wind BLOWS towards `direction`.
        #  planner (deterministic part): a move AGAINST the wind (headwind) costs `headwind_extra` more time (step cost; fuel burn is unchanged); tailwind / crosswind cost nothing extra.
        #  simulator (transition model): after every move the wind pushes the truck one more cell towards `direction` with probability `drift_prob` (free: no cost, no fuel; the plan simply becomes wrong).
        "wind_drift": {"direction": WIND_DIRS[(seed_from_ids(inst) + 3) % 4], "headwind_extra": 1, "drift_prob": 0.15},
    }
    return base
