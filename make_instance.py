"""Make / import your instance WITHOUT a notebook (one command, seconds).

  python scripts/make_instance.py                                   # your city from the saved group (names + CMS IDs) -> data/instance_city.pkl
  python scripts/make_instance.py --size 28 --stops 6 --twists fuel,rush_hour --rival chaser --slip 0.2 --depth 4
  python scripts/make_instance.py --mode official                   # THE ONE TO USE: instructor's oel_instance.py (data/oel_instance.py) + our adapter (data/official.py) -> data/instance.pkl
  python scripts/make_instance.py --mode instructor --script data/oel_instance.py --func build_instance     # run the instructor's generator -> data/instance.pkl
  python scripts/make_instance.py --from-pkl "C:\\path\\given_by_instructor.pkl"                             # use a ready .pkl as the official instance
  python scripts/make_instance.py --costs 1,6,15                    # travel cost of road, grass/sand, mud  -> trucks stay on roads (real-life look)
  python scripts/make_instance.py --show                            # print what is in the current files

Twists: fuel wind_drift rush_hour traffic   (assigned: fuel + wind_drift; rush_hour optional; traffic = our own third twist).
Names + CMS IDs always come from the saved group (UI Welcome window / scripts/set_group.py / OEL_GROUP).
"""
import argparse, importlib.util, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from data import loader as D

REQUIRED = ["group_members", "terrain_grid", "terrain_costs", "blocked_terrain_codes", "start_cell", "delivery_stops", "rival_type", "rival_depth_limit",
            "slip_probability", "game_window_size", "game_blocked_cells", "game_agent_start", "game_rival_start", "game_parcel_cell", "evaluation_weights"]
TWISTS = ["fuel", "wind_drift", "rush_hour", "traffic"]


def summary(inst):
    t = inst.get("twists", {}).get("enabled", [])
    return f"grid {np.asarray(inst['terrain_grid']).shape} | stops {len(inst['delivery_stops'])} | rival {inst['rival_type']} (depth {inst['rival_depth_limit']}) | slip {inst['slip_probability']} | twists {t}\n  {D.stamp(inst)}"


def check(inst):
    miss = [k for k in REQUIRED if k not in inst]
    if miss: sys.exit("ERROR: the instance has no key(s): " + ", ".join(miss) + "  (adapt data/loader.py load_instance only if the instructor's pickle uses other names)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--mode", choices=["city", "instructor", "official"], default="city")
    ap.add_argument("--script", default="data/oel_instance.py"); ap.add_argument("--func", default="build_instance")
    ap.add_argument("--from-pkl"); ap.add_argument("--out"); ap.add_argument("--show", action="store_true")
    ap.add_argument("--size", type=int, default=24); ap.add_argument("--stops", type=int, default=5); ap.add_argument("--water", type=float, default=0.2)
    ap.add_argument("--density", type=float, default=0.7); ap.add_argument("--blk", type=int, default=5)
    ap.add_argument("--twists", help="comma separated, e.g. fuel,rush_hour"); ap.add_argument("--rival", choices=["chaser", "blocker", "interceptor"])
    ap.add_argument("--costs", help="road,offroad,mud travel costs e.g. 1,6,15 (higher off-road cost = the truck keeps to the roads)")
    ap.add_argument("--slip", type=float); ap.add_argument("--depth", type=int)
    ap.add_argument("--preview", action="store_true", help="also write results/figures/instance_preview.png")
    a = ap.parse_args()

    if a.show:
        for f in ("instance.pkl", "instance_city.pkl"):
            p = D.data_path(f); print(f, "->", summary(D.load_instance(p)) if os.path.exists(p) else "missing")
        print("group source:", D.group_source()[0]); return

    if a.from_pkl:                                                     # a ready .pkl from the instructor
        inst = D.load_instance(a.from_pkl); check(inst); out = a.out or D.data_path("instance.pkl")
    elif a.mode == "official":
        from data.official import build_official_instance
        _, g = D.group_source()
        if not g: sys.exit("ERROR: no group yet. Enter names + CMS IDs in the UI Welcome window or run: python scripts/set_group.py")
        inst = build_official_instance(g, script=os.path.abspath(a.script) if a.script != "data/oel_instance.py" else None); out = a.out or D.data_path("instance.pkl")
        o = inst["official"]; print(f"official instance {o['instance_id']}: grid {o['grid_size']}x{o['grid_size']}, costs {o['terrain_cost']}, assigned twists {o['assigned_twists']}")
        if o["unsupported_twists"]: print("WARNING: not implemented in this project:", o["unsupported_twists"])
    elif a.mode == "instructor":
        path = os.path.abspath(a.script)
        if not os.path.exists(path): sys.exit(f"ERROR: {a.script} not found. Copy the instructor's oel_instance.py into backend/data/ (or pass --script).")
        spec = importlib.util.spec_from_file_location("oel_instance", path); mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
        if not hasattr(mod, a.func): sys.exit(f"ERROR: {a.script} has no function '{a.func}'. Functions found: {[n for n in dir(mod) if not n.startswith('_')]}  -> use --func NAME")
        _, g = D.group_source()
        if not g: sys.exit("ERROR: no group yet. Enter names + CMS IDs in the UI Welcome window or run: python scripts/set_group.py")
        inst = getattr(mod, a.func)([i for _, i in g]); inst["group_members"] = g; check(inst); out = a.out or D.data_path("instance.pkl")
    else:
        from map.city_generator import generate_city_instance
        _, g = D.group_source()
        if not g: sys.exit("ERROR: no group yet. Enter names + CMS IDs in the UI Welcome window or run: python scripts/set_group.py")
        inst = generate_city_instance(g, size=a.size, blk=a.blk, water=a.water, density=a.density, n_stops=a.stops); out = a.out or D.data_path("instance_city.pkl")

    if a.twists is not None:
        tw = [t.strip() for t in a.twists.split(",") if t.strip()]; bad = [t for t in tw if t not in TWISTS]
        if bad: sys.exit(f"ERROR: unknown twist(s) {bad}; choose from {TWISTS}")
        if "twists" not in inst: inst["twists"] = D.default_twists(np.asarray(inst["terrain_grid"]), inst)
        inst["twists"]["enabled"] = tw
    if a.costs:
        try: road, off, mud = [float(x) for x in a.costs.split(",")]
        except ValueError: sys.exit("ERROR: --costs needs three numbers, e.g. --costs 1,6,15")
        if not 0 < road <= off <= mud: sys.exit("ERROR: use 0 < road <= offroad <= mud")
        inst["terrain_costs"] = {0: road, 1: off, 2: mud}
    if a.rival: inst["rival_type"] = a.rival
    if a.slip is not None: inst["slip_probability"] = a.slip
    if a.depth is not None: inst["rival_depth_limit"] = a.depth
    D.save_instance(inst, out); print("saved ->", out); print(" ", summary(D.load_instance(out)))
    if a.preview:
        from experiments.pipeline import draw_city
        os.makedirs(os.path.join(D.ROOT, "results", "figures"), exist_ok=True)
        pth = os.path.join(D.ROOT, "results", "figures", "instance_preview.png"); draw_city(inst, [], pth, D.stamp(inst), "Instance preview"); print("preview ->", pth)
    print("Next: restart the backend if it is running (Ctrl+C, start again) and refresh the UI.")


if __name__ == "__main__":
    main()
