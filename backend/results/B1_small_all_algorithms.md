<!-- Asjid Siddique (511847) | Ibrahim Masood (511880) -->
**Asjid Siddique (511847) | Ibrahim Masood (511880)**

| algorithm              | solved   |   cost |   moves |   nodes_expanded |   stored_states |   largest_frontier |   runtime_ms |   peak_memory_KB |
|:-----------------------|:---------|-------:|--------:|-----------------:|----------------:|-------------------:|-------------:|-----------------:|
| BFS                    | True     |     26 |      19 |              232 |             259 |                 28 |         4.69 |             45.7 |
| DFS                    | True     |     72 |      55 |               82 |               0 |                 37 |         1.1  |             19.7 |
| UCS                    | True     |     19 |      19 |              234 |             275 |                 42 |         6.96 |             34.5 |
| DLS (limit 25)         | True     |     34 |      24 |              571 |               0 |                 25 |         7.39 |             12.2 |
| IDS                    | True     |     26 |      19 |            85186 |              19 |                 19 |      1181.93 |             45.8 |
| Greedy [ours]          | True     |     26 |      19 |               20 |              31 |                 12 |         3.44 |             20.9 |
| A* [ours]              | True     |     19 |      19 |               33 |              52 |                 20 |         0.89 |             13.6 |
| Greedy [nearest_stop]  | True     |     26 |      19 |              169 |             189 |                 26 |         3.68 |             20.3 |
| A* [nearest_stop]      | True     |     19 |      19 |              136 |             170 |                 37 |         3.28 |             20.8 |
| Greedy [farthest_stop] | True     |     41 |      25 |              100 |             140 |                 41 |         2.32 |             21.5 |
| A* [farthest_stop]     | True     |     19 |      19 |               85 |             120 |                 38 |         2.1  |             16.7 |
