"""tower/settings.py - the project instance: fleet, parcels, slots, depot bays, risk causes, lambda, disruption events.

The values come from the CMS IDs (same IDs, same instance). If your instructor's `oel_instance.py --project` printed
other numbers, put them in data/project_settings.json (same key names) and they replace the derived ones.
"""
import hashlib, json, os
import numpy as np

CLASSES = ["fragile", "cold_chain", "hazmat"]
RISK_CAUSES = ["road_works", "accident", "festival", "school_zone", "flooding", "protest"]
EVENTS = {
    "road_closure":      "A block of roads closes: routes are replanned and the remaining parcels are scheduled again.",
    "vehicle_breakdown": "One vehicle drops out: its unfinished parcels go back into the CSP.",
    "surge_orders":      "New parcels arrive in the middle of the day.",
    "storm":             "Rain starts: delay risk goes up everywhere and the plan is recomputed.",
    "depot_outage":      "The depot loses a loading bay for two slots.",
}
ZONES = ["north-west", "north", "north-east", "west", "centre", "east", "south-west", "south", "south-east"]
CORRIDORS = {"north corridor": [0, 1, 2], "south corridor": [6, 7, 8], "west corridor": [0, 3, 6], "east corridor": [2, 5, 8]}


def zone_of(cell, rows, cols):
    return min(2, cell[0] * 3 // rows) * 3 + min(2, cell[1] * 3 // cols)


def zone_grid(rows, cols):
    return np.array([[zone_of((r, c), rows, cols) for c in range(cols)] for r in range(rows)])


def _rng(inst, salt):
    ids = sorted(str(c).strip() for _, c in inst["group_members"])
    h = hashlib.sha256(("|".join(ids) + "|project|" + salt).encode()).hexdigest()
    return np.random.default_rng(int(h[:16], 16))


def project_settings(inst, override_path=None):
    rng = _rng(inst, "settings")
    fleet = int(rng.integers(3, 6))
    classes = [str(c) for c in rng.choice(CLASSES, int(rng.integers(2, 4)), replace=False)]
    vehicles = []
    for k in range(fleet):
        can = [c for c in classes if rng.random() < 0.55]
        vehicles.append({"id": f"V{k + 1}", "capacity": int(rng.integers(9, 14)), "classes": can})
    for c in classes:                                  # every special class needs at least one vehicle that can carry it
        if not any(c in v["classes"] for v in vehicles):
            vehicles[int(rng.integers(0, fleet))]["classes"].append(c)
    s = {
        "fleet_size": fleet, "vehicles": vehicles, "special_parcel_classes": classes,
        "parcels_per_day": int(rng.integers(12, 17)), "stress_parcels": int(rng.integers(55, 71)),
        "time_slots": int(rng.integers(8, 11)), "charging_bays": int(rng.integers(2, 4)),
        "risk_causes": [str(c) for c in rng.choice(RISK_CAUSES, 2, replace=False)],
        "risk_factor": round(float(rng.uniform(1.0, 2.5)), 2),
        "disruption_events": [str(e) for e in rng.choice(list(EVENTS), 3, replace=False)],
        "rival_type": inst.get("rival_type", "interceptor"), "rival_depth": int(inst.get("rival_depth_limit", 3)),
        "slip_probability": float(inst.get("slip_probability", 0.15)),
    }
    env = os.environ.get("OEL_PROJECT_SETTINGS", "").strip()      # deployed server: the instructor's values without touching files
    if env:
        try:
            extra = json.loads(env)
            for k, v in extra.items():
                if k in s: s[k] = v
            if "fleet_size" in extra and "vehicles" not in extra:
                s["vehicles"] = [dict(vehicles[k % len(vehicles)], id=f"V{k + 1}") for k in range(int(s["fleet_size"]))]
            s["fleet_size"] = len(s["vehicles"]); s["source"] = "OEL_PROJECT_SETTINGS"
            return s
        except Exception:
            pass
    path = override_path or os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data", "project_settings.json")
    if os.path.exists(path):
        try:
            extra = json.load(open(path, encoding="utf-8"))
            for k, v in extra.items():
                if k in s: s[k] = v
            if "fleet_size" in extra and "vehicles" not in extra:      # a new fleet size means new vehicles
                s["vehicles"] = [dict(vehicles[k % len(vehicles)], id=f"V{k + 1}") for k in range(int(s["fleet_size"]))]
            s["source"] = "data/project_settings.json"
        except Exception:
            s["source"] = "derived from the CMS IDs"
    else:
        s["source"] = "derived from the CMS IDs"
    s["fleet_size"] = len(s["vehicles"])
    return s
