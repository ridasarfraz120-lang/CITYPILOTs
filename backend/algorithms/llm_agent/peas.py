"""llm_agent/peas.py - PEAS description, environment classification and agent type for YOUR instance and twists (Lab 3)."""
import numpy as np


TWIST_TEXT = {
    "wind_drift": ("Wind drift", "cost: a headwind move costs more; transition model: after a move the wind may push the truck one extra cell downwind (the plan becomes wrong)"),
    "fuel": ("Fuel limit with charging stations", "state gains the fuel level; a move is illegal without fuel; stations refill"),
    "rush_hour": ("Rush-hour time-varying costs", "state gains the time tick; road cells cost more during the rush window"),
    "traffic": ("Traffic congestion (our own third twist)", "cost function: static congestion overlay (extra cost on busy cells)"),
}


def enabled_twists(instance):
    return instance.get("twists", {}).get("enabled", []) or ["fuel", "wind_drift"]


def peas(instance):
    tw = enabled_twists(instance); grid = np.asarray(instance["terrain_grid"])
    names = "; ".join(f"{TWIST_TEXT[t][0]}" for t in tw if t in TWIST_TEXT)
    return {
        "Performance": "Total travel cost (sum of terrain costs plus the penalties of the active twists) to deliver every parcel; stay within the fuel limit; "
                       "win the race against the rival; minimise replans.",
        "Environment": f"{grid.shape[0]}x{grid.shape[1]} grid city (roads, grass, mud, fords = shallow river crossings, blocked water/houses), {len(instance['delivery_stops'])} stops, one {instance['rival_type']} rival, "
                       f"slip probability {instance['slip_probability']}. Twists: {names or 'none'}.",
        "Actuators": "Move UP / DOWN / LEFT / RIGHT (may slip sideways); deliver a parcel by entering its stop cell" + ("; refuel at a station" if "fuel" in tw else "") + ".",
        "Sensors": "Own cell, terrain costs, delivered / pending stops, rival position" + (", fuel gauge" if "fuel" in tw else "") + (", time tick" if "rush_hour" in tw else "") + (", wind direction" if "wind_drift" in tw else "")
                   + (", traffic level of each cell" if "traffic" in tw else "") + "; a slip is observed only after the move.",
    }


def environment_classification(instance):
    tw = enabled_twists(instance); has = lambda t: t in tw
    return [
        ("Observability", "Fully observable: the grid, costs, stops, the rival and the twist state (fuel, time tick, traffic) are all known."),
        ("Determinism", "Stochastic: moves slip with probability p" + (" and the wind pushes the truck one extra cell with probability q" if has("wind_drift") else "") + "; the planners assume deterministic moves and replan after every slip."),
        ("Episodic / sequential", "Sequential: a move changes the delivered set" + (", the fuel level" if has("fuel") else "") + (", the time tick" if has("rush_hour") else "") + (", the position (wind pushes)" if has("wind_drift") else "") + " and so every later cost."),
        ("Static / dynamic", "Dynamic: the rival moves" + (" and rush-hour costs change with the time tick" if has("rush_hour") else "") + (" and the wind moves the truck" if has("wind_drift") else "") + " while the agent plans / executes."),
        ("Discrete / continuous", "Discrete: grid cells, unit moves, integer costs" + (", integer fuel" if has("fuel") else "") + "."),
        ("Agents", "Multi-agent, competitive: the rival (chaser / blocker / interceptor) is an adversary, handled with Minimax / Alpha-Beta on a reduced game."),
    ]


AGENT_TYPE = ("Utility-based (goal-based at its core). The goal 'all parcels delivered' alone does not choose between routes; costs, fuel and the rival "
              "make the agent maximise utility = -(travel cost) with win/loss terms. A simple reflex agent fails because the next move depends "
              "on history (which parcels are delivered, fuel left), on look-ahead (a cheap-looking mud cell can cost more later) and on the rival, "
              "none of which a condition-action rule on the current percept can capture.")
