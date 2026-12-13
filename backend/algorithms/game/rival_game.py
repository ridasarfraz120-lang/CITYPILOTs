"""game/rival_game.py - The reduced game (a local window around the agent) and YOUR evaluation function (features x weights) in RivalGame.evaluate."""


def manhattan(a, b):
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


class RivalGame:
    """Reduced two-player game on a small window. MAX = our agent, MIN = rival.
    Terminal (agent's view): +1000 agent reaches parcel first; -1000 rival catches agent or reaches parcel."""
    MOVES = [(-1, 0), (1, 0), (0, -1), (0, 1)]
    WIN_VALUE, LOSS_VALUE = 1000, -1000

    def __init__(self, window_size, parcel_cell, evaluation_weights, blocked_cells=()):
        self.window_size, self.parcel_cell = window_size, tuple(parcel_cell)
        self.weights, self.blocked_cells = evaluation_weights, set(map(tuple, blocked_cells))

    def legal_moves(self, pos):
        out = []
        for dr, dc in self.MOVES:
            r, c = pos[0] + dr, pos[1] + dc
            if 0 <= r < self.window_size and 0 <= c < self.window_size and (r, c) not in self.blocked_cells:
                out.append((r, c))
        return out

    def is_terminal(self, a, r):
        return a == self.parcel_cell or r == self.parcel_cell or a == r

    def terminal_value(self, a, r):
        return self.LOSS_VALUE if (a == r or r == self.parcel_cell) else self.WIN_VALUE

    def evaluate(self, a, r):
        """4 weighted features: race_lead (who is closer to the parcel), keep_away (distance to rival),
        progress (own distance to parcel), mobility (not cornered). Higher = better for the agent."""
        da, dr_, dar = manhattan(a, self.parcel_cell), manhattan(r, self.parcel_cell), manhattan(a, r)
        w = self.weights
        return (w["race_lead"] * (dr_ - da) + w["keep_away"] * dar + w["progress"] * (-da) + w["mobility"] * len(self.legal_moves(a)))


RIVAL_TYPE_WEIGHTS = {
    "chaser":      {"race_lead": 0.0, "keep_away": 3.0, "progress": 0.0, "mobility": 0.0},
    "interceptor": {"race_lead": 3.0, "keep_away": 0.0, "progress": 0.0, "mobility": 0.0},
    "blocker":     {"race_lead": 1.5, "keep_away": 1.5, "progress": 0.0, "mobility": 0.0},
}
