export type Step = { part: "live" | "tech"; tab: string; title: string; mins: string; click: string; say: string; notes: string[]; preset?: any };

export const STEPS: Step[] = [
  { part: "live", tab: "tower", title: "Meet the control tower", mins: "0:45", click: "A normal day runs by itself (disruptions off)",
    say: "This is one delivery company in our OEL city: three vehicles, nine time slots, a depot, and a rival that tries to intercept us.",
    notes: ["Every route comes from our OEL planner through two functions: plan(start, goals) and cost(a, b).", "Green ticks are parcels delivered inside their time window, amber ones are late.", "The thin dashed trail is where a vehicle has been; R is the rival."],
    preset: { config: "C2", seed: 104, events: false, auto: true } },
  { part: "live", tab: "tower", title: "Same day, three configurations", mins: "0:45", click: "Press the Compare all three button",
    say: "C0 is the OEL planner alone, C1 adds the CSP scheduler, C2 adds risk-aware costs. Same weather and parcels for all three.",
    notes: ["C0 hands parcels out round-robin: it ignores time windows, vehicle abilities and capacity.", "C1 solves a CSP first, so every rule is satisfied before anyone drives.", "C2 changes only the road costs: cost x (1 + lambda x P(delay))."],
    preset: { config: "C2", seed: 104, events: false, compareAll: true } },
  { part: "live", tab: "tower", title: "A day with disruptions", mins: "1:30", click: "A new day plays: watch the red markers on the timeline",
    say: "Now the world fights back. A vehicle breaks down and a storm starts. Each time, the CSP schedules the rest of the day again.",
    notes: ["The event log on the left shows what fired, which solver ran, how many parcels moved.", "'Best effort' means no conflict-free schedule exists any more, for example only one vehicle could carry hazmat and it broke down.", "Those parcels are reported as not served instead of being hidden."],
    preset: { config: "C2", seed: 100, events: true, auto: true } },
  { part: "live", tab: "dispatcher", title: "One request in plain language", mins: "1:00", click: "The request is sent for you; read the JSON and the validator line",
    say: "The user just types a sentence. The LLM only writes JSON. Nothing runs until our validator has checked every name and value.",
    notes: ["Four tools: plan_route, simulate, reschedule, query_risk.", "The answer text is built from the tool result, never from the LLM, so it cannot sound surer than the numbers.", "A wrong tool or an invented value is logged as an incident and the LLM gets one repair attempt."],
    preset: { ask: "Vehicle V2 broke down at slot 4. Fix the schedule." } },
  { part: "live", tab: "compare", title: "The numbers with confidence intervals", mins: "1:00", click: "The 10-day comparison starts; talk while it runs",
    say: "Ten simulated days, paired by day. Scheduling clearly helps. Risk-aware costs do not show a clear gain here, and we say so.",
    notes: ["Paired differences remove the day-to-day noise; an interval that contains 0 is not a proven difference.", "Slips and the rival add much more variation than the risk costs remove.", "More days or a larger lambda would narrow or enlarge that effect."],
    preset: { start: true, days: 10 } },
  { part: "tech", tab: "rival", title: "Task 1: the rival agent", mins: "1:00", click: "Replay a game, then read the tables",
    say: "A 7 by 7 game around our vehicle. Minimax and Alpha-Beta give the same value, Alpha-Beta searches far fewer nodes.",
    notes: ["Evaluation function: race lead, keep away, progress, mobility; weights tuned by a small grid experiment.", "40 games with 95% Wilson intervals; slipping forces a replan from the new cell.", "The same Alpha-Beta also steers our vehicles around the rival inside the daily simulation."],
    preset: { seed: 3 } },
  { part: "tech", tab: "schedule", title: "Task 2: fleet scheduling as a CSP", mins: "1:00", click: "Solve the daily instance, then look at the solver table",
    say: "One variable per parcel, value is (vehicle, slot). Six rules, two solvers written from scratch.",
    notes: ["Backtracking uses MRV and forward checking, so it is complete and can prove 'no solution'.", "Min-conflicts repairs a random assignment: fast on big loose instances, but it can only give up, never prove.", "Rule (d) calls the OEL cost function to check that a vehicle has time to drive between parcels."],
    preset: { instance: "daily", method: "backtracking" } },
  { part: "tech", tab: "risk", title: "Task 3: delivery risk", mins: "1:15", click: "Rain and a rush-hour slot are set; click the Delay node",
    say: "A Bayesian network learned by counting simulated deliveries. Exact inference with pgmpy, rejection sampling written by us.",
    notes: ["Seven nodes: weather, rush hour, zone, congestion, two risk causes, delay.", "Explaining away: seeing heavy congestion makes the other cause less likely.", "Rejection sampling needs many samples when the evidence is rare: compare 1,000 with 100,000."],
    preset: { weather: "rain", slot: 2, node: "Delay" } },
  { part: "tech", tab: "dispatcher", title: "Where the LLM goes wrong", mins: "0:45", click: "All 10 test requests run; open an incident",
    say: "Ten requests, every wrong tool and invented value is caught before anything executes.",
    notes: ["Incident kinds: wrong tool, invented value, not JSON.", "Safeguards: schema validation, an independent intent check, one repair attempt, and never executing a rejected call.", "Ethics: a confident wrong answer could delay a neighbourhood, so numbers always come from the tools."],
    preset: { suite: true } },
  { part: "tech", tab: "demo", title: "Code map and questions", mins: "0:30", click: "Scroll to the code map",
    say: "Everything reproduces with one command: python run_tower.py. The tests cover the planner, CSP, network and validator.",
    notes: ["Each member should be able to explain any file in the code map.", "The instructor may change one instance parameter: edit data/project_settings.json and rerun."],
    preset: { scroll: "codemap" } },
];

export const EXPLAIN: Record<string, string[]> = {
  demo: ["Start with the pipeline picture: parcels become a schedule, the schedule becomes routes, vehicles drive against a rival, disruptions send us back to the scheduler.", "The dispatcher sits on top and calls the same four building blocks.", "Use the green Start demo button: it walks through the whole demonstration and pre-loads every screen."],
  tower: ["One simulated day: the CSP schedules, the OEL planner routes, vehicles move with slips and the rival, disruptions trigger a new schedule.", "Press Play, or drag the time slider. Green tick = on time, amber = late, grey cross = not served.", "On-time rate, driving cost and rival hits are exactly the three measures of the C0/C1/C2 comparison."],
  rival: ["A small game around our vehicle: it moves, the rival replies, and so on. Alpha-Beta prunes what Minimax would still search.", "Our evaluation function has four features; the weights come from a tuning experiment.", "Slip: with probability 0.12 the move goes sideways and the vehicle plans again."],
  schedule: ["Variables are parcels, values are (vehicle, slot). Rules a to f are in the table on the left.", "Backtracking + MRV + forward checking is complete; min-conflicts is a local repair method.", "The over-constrained row is the key insight: only backtracking can prove that no schedule exists."],
  risk: ["Counting simulated deliveries gives every probability table. The simulator is the real world, the network never sees its formulas.", "Exact answers come from pgmpy; our rejection sampler is checked against them at 1,000 and 100,000 samples.", "The planner multiplies a road's cost by 1 + lambda x P(delay), so risky zones cost more."],
  compare: ["C0 is the OEL planner alone, C1 adds CSP scheduling, C2 adds risk-aware costs.", "Days are paired: same weather, parcels and disruptions for all three, so differences are meaningful.", "A confidence interval that contains 0 means we cannot claim a difference."],
  dispatcher: ["The LLM only writes JSON. The validator checks the tool name and every value against the real instance.", "A wrong tool or an invented value is an incident: it is logged, the LLM gets one repair attempt, an invalid call is never executed.", "Answers are written from tool results, not by the LLM."],
};

export const CODE_MAP = [
  { task: "Shared", file: "algorithms/tower/planner_api.py", what: "plan(start, goals) and cost(a, b) on top of the OEL costs; checked against the OEL A* in the tests" },
  { task: "Task 1", file: "algorithms/tower/rival_task.py + algorithms/game/", what: "Minimax, Alpha-Beta, evaluation function, 40-game experiment, windowed move used in the city" },
  { task: "Task 2", file: "algorithms/tower/csp.py", what: "FleetCSP: rules a-f, backtracking + MRV + forward checking, min-conflicts, full rule check" },
  { task: "Task 3", file: "algorithms/tower/risk.py", what: "simulator, counted tables, pgmpy exact inference, rejection sampling, risk multiplier" },
  { task: "Task 4", file: "algorithms/tower/simulation.py", what: "daily loop, disruptions, rescheduling, C0 / C1 / C2 comparison with confidence intervals" },
  { task: "Task 4", file: "algorithms/tower/dispatcher.py + state.py", what: "four tools, argument validator, incident log, 10 test requests" },
  { task: "Run", file: "run_tower.py, tests/test_tower.py", what: "one command for all results and figures; 11 tests" },
];

export const QA = [
  ["Why does Alpha-Beta give the same value as Minimax?", "It only skips branches that cannot change the value at the root. The tests compare both on every depth."],
  ["Why can min-conflicts not prove that a schedule is impossible?", "It repairs one assignment and stops at a step limit. Backtracking searches the whole tree with pruning, so exhausting it is a proof."],
  ["What does explaining away mean here?", "Delay has two possible causes. Once we see heavy congestion, a second cause such as a festival becomes less likely, even though they are independent a priori."],
  ["Why is C2 not clearly better than C1?", "Risk-aware costs only reroute. Delay is random and slips and the rival add more noise, so the paired interval contains 0 at 10 to 20 days."],
  ["What stops the LLM from inventing a stop number?", "validate_call checks every argument against the real instance before execution; the failure is logged and the call is never run."],
  ["What changes if the instructor edits one parameter?", "Edit data/project_settings.json (or the instance) and rerun python run_tower.py; every table and figure is regenerated."],
];

export const CHECKLIST = [
  { task: "Task 1 · Rival agent", tab: "rival", color: "#f43f5e", items: ["7×7 game, Minimax then Alpha-Beta, rival type and depth from the instance", "Our own evaluation function, 4 features, weights tuned by an experiment", "Slip probability, replanning from the new cell", "Nodes searched per depth for both searches", "40 games: wins / draws / losses with 95% intervals", "How often replanning was needed"] },
  { task: "Task 2 · Fleet scheduling", tab: "schedule", color: "#3b82f6", items: ["CSP model with the six rules a to f in a table", "Backtracking with MRV and forward checking (daily instance)", "Min-conflicts on the larger stress instance", "Table: assignments tried and run time for both methods", "When each method works better, including an unsolvable case"] },
  { task: "Task 3 · Delivery risk", tab: "risk", color: "#10b981", items: ["Bayesian network with 7 nodes and its graph", "Probability tables counted from 4,000 simulated deliveries", "Exact inference in pgmpy: 5 queries, one shows explaining away", "Our own rejection sampling vs exact at 1,000 and 100,000 samples", "Risk-aware road costs and a route that changes because of risk"] },
  { task: "Task 4 · Integration and dispatcher", tab: "tower", color: "#f59e0b", items: ["Daily loop: CSP schedule, risk-aware routes, slips and rival, rescheduling on disruptions", "LLM dispatcher with four tools and an argument validator", "10 plain-language requests, every wrong tool or invented value logged", "C0 / C1 / C2 over 10 to 30 days with mean and 95% interval"] },
  { task: "Deliverables", tab: "demo", color: "#8b5cf6", items: ["Dashboard with map, routes, schedule, risk, rival and dispatcher", "One command: python run_tower.py (README and requirements included)", "Names and CMS IDs on every screen, table, figure and console output"], later: ["IEEE report (8 to 10 pages): not part of this build"] },
];
