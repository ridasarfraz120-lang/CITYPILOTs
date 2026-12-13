"""Set / show / clear YOUR group (full names + CMS IDs). Everything (stamp, seeds, tables, UI) follows it - no pickle editing.

  python scripts/set_group.py                                     # interactive: asks for each member (add / edit / remove)
  python scripts/set_group.py --names "Ali Khan,Sara Ahmed,Omar Raza" --ids "123456,234567,345678"
  python scripts/set_group.py --members "Ali Khan:123456;Sara Ahmed:234567;Omar Raza:345678"
  python scripts/set_group.py --show                              # print the current group and where it comes from
  python scripts/set_group.py --clear                             # forget data/group.json (falls back to the pickle)
  add --size 28 --stops 6 --water 0.25 --density 0.7 to shape the generated city, or --no-city to keep the current one

Saved in backend/data/group.json. On a server (Railway) set the environment variable OEL_GROUP instead (see README).
"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from data import loader as D
from map.city_generator import generate_city_instance


def ask_members(current):
    print("Enter 3 or 4 members. Press Enter on a name to keep the shown value; type '-' as the name to remove that row; blank new row to finish.")
    out, k = [], 0
    while True:
        old = current[k] if k < len(current) else ("", "")
        n = input(f"  member {k + 1} full name [{old[0]}]: ").strip() or old[0]
        if n == "-": k += 1; continue
        if not n: break
        i = input(f"  member {k + 1} CMS ID    [{old[1]}]: ").strip() or old[1]
        out.append((n, i)); k += 1
        if k >= 4: break
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--names"); ap.add_argument("--ids"); ap.add_argument("--members"); ap.add_argument("--show", action="store_true"); ap.add_argument("--clear", action="store_true")
    ap.add_argument("--no-city", action="store_true", help="do not regenerate data/instance_city.pkl")
    ap.add_argument("--size", type=int, default=24); ap.add_argument("--stops", type=int, default=5); ap.add_argument("--water", type=float, default=0.2); ap.add_argument("--density", type=float, default=0.7); ap.add_argument("--blk", type=int, default=5)
    a = ap.parse_args()
    src, cur = D.group_source()
    if a.show: print("source:", src); print("group :", cur or D.stamp(D.load_instance())); return
    if a.clear: D.clear_group(); print("data/group.json removed; now using:", D.stamp(D.load_instance())); return
    if a.members: members = D.parse_group(a.members)
    elif a.names or a.ids:
        names = [x.strip() for x in (a.names or "").split(",") if x.strip()]; ids = [x.strip() for x in (a.ids or "").split(",") if x.strip()]
        if len(names) != len(ids): sys.exit("ERROR: give the same number of --names and --ids")
        members = list(zip(names, ids))
    else:
        if not sys.stdin.isatty(): sys.exit("Run in a terminal for the interactive mode, or use --names/--ids or --members.")
        members = ask_members(cur or [(n, i) for n, i in D.load_instance()["group_members"]])
    errs = D.validate_group(members)
    if errs: sys.exit("ERROR:\n  - " + "\n  - ".join(errs))
    D.set_group(members)
    print("group saved ->", D.GROUP_FILE); print(" ", D.stamp({"group_members": members}))
    if not a.no_city:
        city = generate_city_instance(members, size=a.size, blk=a.blk, water=a.water, density=a.density, n_stops=a.stops)
        D.save_instance(city, D.data_path("instance_city.pkl")); print("city regenerated from your CMS IDs:", city["terrain_grid"].shape, "start", city["start_cell"], "stops", len(city["delivery_stops"]))
    print("Next: python run_all.py   (restart the backend if it is running)")


if __name__ == "__main__":
    main()
