"""world/terrain.py - ONE place that defines the terrain codes (Lab 1), so every module agrees on what a number in the grid means.

    code 0 = road      code 1 = grass / sand      code 2 = mud      code 3 = BLOCKED (house / water)      code 4 = FORD (shallow river crossing)

The instructor's oel_instance.py uses 0 road, 1 grass, 2 mud, 3 ford and -1 blocked.  data/official.py translates it into the codes above
(ford 3 -> 4, blocked -1 -> 3) so that every older module (blocked = 3) keeps working unchanged.
"""
ROAD, GRASS, MUD, BLOCKED, FORD = 0, 1, 2, 3, 4

TERRAIN_NAMES = {"road": ROAD, "grass": GRASS, "mud": MUD, "ford": FORD}        # names the dispatcher may use (e.g. 'avoid ford')
CODE_NAME = {ROAD: "road", GRASS: "grass", MUD: "mud", BLOCKED: "blocked", FORD: "ford"}
OFFICIAL_TO_CODE = {0: ROAD, 1: GRASS, 2: MUD, 3: FORD, -1: BLOCKED}            # oel_instance.py grid value -> our code
OFFICIAL_NAME_TO_CODE = {"road": ROAD, "grass": GRASS, "mud": MUD, "ford": FORD}
DEFAULT_COSTS = {ROAD: 1, GRASS: 2, MUD: 5, FORD: 8}                             # used only by OUR generated cities; the official instance brings its own costs
