"""game/minimax.py - Minimax (Lab 7), written from scratch; counts expanded nodes."""


def minimax(game, a, r, depth, agent_to_move, counter):
    counter["nodes"] += 1
    if game.is_terminal(a, r): return game.terminal_value(a, r)
    if depth == 0: return game.evaluate(a, r)
    if agent_to_move:
        return max(minimax(game, m, r, depth - 1, False, counter) for m in game.legal_moves(a))
    return min(minimax(game, a, m, depth - 1, True, counter) for m in game.legal_moves(r))


def minimax_best_agent_move(game, a, r, depth):
    counter = {"nodes": 0}; values = {m: minimax(game, m, r, depth - 1, False, counter) for m in game.legal_moves(a)}
    return max(values, key=values.get), values, counter["nodes"]
