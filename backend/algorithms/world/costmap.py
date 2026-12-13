"""world/costmap.py - NumPy world model (Lab 1): the cost map built with ONE vectorised table lookup, the same thing with pure-Python loops, and the speed-up benchmark."""
import numpy as np
import time


def build_cost_map_vectorised(terrain_grid, terrain_costs, blocked_codes):
    """One NumPy lookup instead of a Python double loop. Blocked cells get +inf."""
    grid = np.asarray(terrain_grid)
    lookup = np.full(int(grid.max()) + 1, np.inf)
    for code, cost in terrain_costs.items():
        if int(code) < len(lookup): lookup[int(code)] = cost
    for code in blocked_codes:
        if int(code) < len(lookup): lookup[int(code)] = np.inf
    return lookup[grid]


def build_cost_map_loop(terrain_grid, terrain_costs, blocked_codes):
    rows, cols = np.asarray(terrain_grid).shape; out = [[0.0] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            code = int(terrain_grid[r][c])
            out[r][c] = float("inf") if code in blocked_codes or code not in terrain_costs else float(terrain_costs[code])
    return np.array(out)


def benchmark_cost_map(instance, repeats=300, tile=8):
    """Speed-up of the vectorised cost map over a pure-Python loop (on the instance tiled up for a measurable signal)."""
    grid = np.tile(np.asarray(instance["terrain_grid"]), (tile, tile)); costs, blocked = instance["terrain_costs"], set(instance["blocked_terrain_codes"])
    assert np.array_equal(build_cost_map_vectorised(grid, costs, blocked), build_cost_map_loop(grid, costs, blocked))
    t0 = time.perf_counter()
    for _ in range(repeats): build_cost_map_loop(grid, costs, blocked)
    loop_s = (time.perf_counter() - t0) / repeats
    t0 = time.perf_counter()
    for _ in range(repeats): build_cost_map_vectorised(grid, costs, blocked)
    vec_s = (time.perf_counter() - t0) / repeats
    return {"grid_shape": list(grid.shape), "loop_ms": loop_s * 1e3, "vectorised_ms": vec_s * 1e3, "speedup": loop_s / vec_s}
