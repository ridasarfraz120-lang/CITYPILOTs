"""game/alphabeta.py - Alpha-Beta with YOUR own move ordering (Lab 8) and the node-count / pruning table."""
import math
from .minimax import minimax


def alpha_beta(game, a, r, depth, agent_to_move, alpha, beta, counter, use_move_ordering=True):
    """Same value as Minimax, but prunes. OWN MOVE ORDERING: try the move the evaluation function likes best first."""
    counter["nodes"] += 1
    if game.is_terminal(a, r): return game.terminal_value(a, r)
    if depth == 0: return game.evaluate(a, r)
    if agent_to_move:
        moves = game.legal_moves(a)
        if use_move_ordering: moves.sort(key=lambda m: game.evaluate(m, r), reverse=True)
        best = -math.inf
        for m in moves:
            best = max(best, alpha_beta(game, m, r, depth - 1, False, alpha, beta, counter, use_move_ordering))
            alpha = max(alpha, best)
            if alpha >= beta: break                       # prune: MIN above will never allow this branch
        return best
    moves = game.legal_moves(r)
    if use_move_ordering: moves.sort(key=lambda m: game.evaluate(a, m))
    best = math.inf
    for m in moves:
        best = min(best, alpha_beta(game, a, m, depth - 1, True, alpha, beta, counter, use_move_ordering))
        beta = min(beta, best)
        if alpha >= beta: break
    return best


def alpha_beta_best_agent_move(game, a, r, depth, use_move_ordering=True):
    counter = {"nodes": 0}; values, alpha = {}, -math.inf
    moves = game.legal_moves(a)
    if use_move_ordering: moves.sort(key=lambda m: game.evaluate(m, r), reverse=True)
    for m in moves:
        v = alpha_beta(game, m, r, depth - 1, False, alpha, math.inf, counter, use_move_ordering)
        values[m] = v; alpha = max(alpha, v)
    return max(values, key=values.get), values, counter["nodes"]


def pruning_table(game, a0, r0, max_depth):
    rows = []
    for d in range(2, max_depth + 1):
        c1, c2, c3 = {"nodes": 0}, {"nodes": 0}, {"nodes": 0}
        v1 = minimax(game, a0, r0, d, True, c1)
        v2 = alpha_beta(game, a0, r0, d, True, -math.inf, math.inf, c2, True)
        v3 = alpha_beta(game, a0, r0, d, True, -math.inf, math.inf, c3, False)
        assert v1 == v2 == v3, "Alpha-Beta must equal Minimax"
        rows.append({"depth": d, "minimax_nodes": c1["nodes"], "alphabeta_no_ordering": c3["nodes"], "alphabeta_our_ordering": c2["nodes"],
                     "saved_pct_no_ordering": round(100 * (1 - c3["nodes"] / c1["nodes"]), 1),
                     "saved_pct_our_ordering": round(100 * (1 - c2["nodes"] / c1["nodes"]), 1), "root_value": v1})
    return rows
