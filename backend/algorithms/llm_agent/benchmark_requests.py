"""llm_agent/benchmark_requests.py - The 20 natural-language dispatcher requests of increasing difficulty."""


# ------------------------------------------------------------------ the 20 dispatcher requests (level = difficulty 1..5)
REQUESTS = [
    (1, 1, "Plan the cheapest route that delivers all parcels.", {}),
    (2, 1, "Use A* to plan the delivery route.", {"algorithm": "astar"}),
    (3, 1, "Plan the delivery route using UCS.", {"algorithm": "ucs"}),
    (4, 1, "Plan a route with BFS and tell me its cost.", {"algorithm": "bfs"}),
    (5, 2, "Deliver stop 3 first, then the rest.", {"first_stop": 3}),
    (6, 2, "Avoid mud while delivering everything.", {"avoid_terrain": ["mud"]}),
    (7, 2, "Deliver stop 2 first and use UCS.", {"first_stop": 2, "algorithm": "ucs"}),
    (8, 2, "Use greedy search to plan the route and report the cost.", {"algorithm": "greedy"}),
    (9, 3, "Deliver stop 3 first, avoid mud, and use A*.", {"first_stop": 3, "avoid_terrain": ["mud"], "algorithm": "astar"}),
    (10, 3, "Visit stop 2 then stop 1 before the rest.", {"order": [2, 1]}),
    (11, 3, "Plan the cheapest route and simulate it with slip probability 0.2.", {"simulate": 0.2}),
    (12, 3, "Avoid ford and simulate the delivery with slip probability 0.3.", {"avoid_terrain": ["ford"], "simulate": 0.3}),
    (13, 4, "Plan with the fuel limit and check the fuel is enough.", {"twists": ["fuel"], "fuel_check": True}),
    (14, 4, "Use a fuel capacity of 30 and tell me whether it is enough.", {"twists": ["fuel"], "fuel_capacity": 30, "fuel_check": True}),
    (15, 4, "Plan around rush hour and deliver stop 1 first.", {"twists": ["rush_hour"], "first_stop": 1}),
    (16, 4, "Avoid mud, respect the fuel limit, and deliver stop 2 first.", {"avoid_terrain": ["mud"], "twists": ["fuel"], "first_stop": 2}),
    (17, 5, "Deliver stop 3 first, avoid mud, respect the fuel limit, then simulate with slip probability 0.2.",
     {"first_stop": 3, "avoid_terrain": ["mud"], "twists": ["fuel"], "simulate": 0.2}),
    (18, 5, "Visit stop 2 then stop 3, avoid ford, and use A* with wind drift.", {"order": [2, 3], "avoid_terrain": ["ford"], "algorithm": "astar", "twists": ["wind_drift"]}),
    (19, 5, "Use UCS with rush hour and traffic, deliver stop 1 first, avoid mud, and check the fuel.",
     {"algorithm": "ucs", "twists": ["rush_hour", "traffic", "fuel"], "first_stop": 1, "avoid_terrain": ["mud"], "fuel_check": True}),
    (20, 5, "Under a cost budget of 5, plan the cheapest delivery and say if it is impossible.", {"max_cost": 5}),
]
