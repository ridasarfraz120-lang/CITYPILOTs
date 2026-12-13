<!-- Asjid Siddique (511847) | Ibrahim Masood (511880) -->
**Asjid Siddique (511847) | Ibrahim Masood (511880)**

| algorithm   | solved   |   cost |   moves |   nodes_expanded |   stored_states |   largest_frontier |   runtime_ms |   peak_memory_KB | twists                |
|:------------|:---------|-------:|--------:|-----------------:|----------------:|-------------------:|-------------:|-----------------:|:----------------------|
| UCS         | True     |    180 |     117 |            24130 |           24983 |                897 |       589.6  |           4322.3 | no twists             |
| A* ours     | True     |    180 |     117 |             2342 |            2719 |                429 |        92.21 |            631.3 | no twists             |
| A* farthest | True     |    180 |     117 |             6384 |            7112 |                788 |       210.1  |           1199.2 | no twists             |
| A* nearest  | True     |    180 |     117 |            15126 |           16084 |               1038 |       500.34 |           2570.1 | no twists             |
| Greedy ours | True     |    282 |     135 |              518 |             711 |                194 |        12.08 |            247.3 | no twists             |
| A* ours     | True     |    183 |     119 |             4430 |           12174 |               1613 |       248.36 |           3512.3 | fuel (assigned)       |
| A* farthest | True     |    183 |     119 |            12832 |           34431 |               2536 |       997.1  |           7977.6 | fuel (assigned)       |
| Greedy ours | True     |    308 |     155 |            14640 |           17713 |               3074 |       385.29 |           3458   | fuel (assigned)       |
| UCS         | True     |    216 |     115 |            24200 |           25087 |                950 |       593.49 |           4298.2 | wind_drift (assigned) |
| A* ours     | True     |    216 |     115 |             3772 |            4326 |                637 |       166.92 |           1163.1 | wind_drift (assigned) |
| A* farthest | True     |    216 |     115 |             7995 |            8797 |                891 |       275.08 |           1422.8 | wind_drift (assigned) |
| A* nearest  | True     |    216 |     115 |            16061 |           16956 |                996 |       531.88 |           2648.8 | wind_drift (assigned) |
| Greedy ours | True     |    324 |     135 |              518 |             711 |                194 |        11.51 |            101.7 | wind_drift (assigned) |
| UCS         | True     |    270 |     113 |            24720 |           25372 |                665 |       532.84 |           4297.6 | traffic (3rd twist)   |
| A* ours     | True     |    270 |     113 |             1078 |            1284 |                232 |       161.86 |            669.3 | traffic (3rd twist)   |
| A* farthest | True     |    270 |     113 |             7388 |            8033 |                718 |       259.38 |           1272.3 | traffic (3rd twist)   |
| A* nearest  | True     |    270 |     113 |            16116 |           16905 |                912 |       599.18 |           2646.7 | traffic (3rd twist)   |
| Greedy ours | True     |    382 |     137 |              340 |             501 |                162 |         7.93 |            156.6 | traffic (3rd twist)   |
| UCS         | True     |    210 |     115 |           144052 |          148808 |               5357 |      4706.36 |          22699.2 | rush_hour (optional)  |
| A* ours     | True     |    210 |     115 |            23404 |           26740 |               4018 |       828.89 |           6029.9 | rush_hour (optional)  |
| A* farthest | True     |    210 |     115 |            48727 |           53022 |               5338 |      2174.57 |          10290.1 | rush_hour (optional)  |
| A* nearest  | True     |    210 |     115 |            95993 |          101809 |               6883 |      4491.78 |          19393.3 | rush_hour (optional)  |
| Greedy ours | True     |    323 |     135 |             2711 |            3555 |                845 |        65.11 |            549.8 | rush_hour (optional)  |
| A* ours     | True     |    311 |     115 |             5940 |           14609 |               2111 |       319.98 |           3767.6 | fuel+wind+traffic     |
