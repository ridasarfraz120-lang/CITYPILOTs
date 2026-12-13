import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
afterEach(() => { cleanup(); localStorage.clear(); });
import Page from "../app/page";
import AgentStudio from "../components/agent/AgentStudio";

const T = { timeout: 280000, interval: 250 };          // the official instance is 39x39 (fuel + wind runs replan many times)
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const tab = (label: RegExp) => fireEvent.click(screen.getAllByRole("button", { name: label })[0]);
const ptr = (el: Element, type: string, p: { clientX: number; clientY: number }) => fireEvent(el, new MouseEvent(type, { bubbles: true, clientX: p.clientX, clientY: p.clientY }));
const slider = (label: string) => screen.getByText(label).closest("label")!.nextElementSibling as HTMLInputElement;

describe("Delivery agent UI (real API)", () => {
  it("full tour: plan, run, every tab", async () => {
    const errors: any[] = []; const spy = vi.spyOn(console, "error").mockImplementation((...a) => { errors.push(a.map(String).join(" ")); });
    render(<Page />);
    await waitFor(() => expect(screen.getByText(/API connected/)).toBeTruthy(), T);
    expect(screen.getAllByText(/Member Three Full Name/).length).toBeGreaterThan(0);                       // names + CMS IDs visible

    // --- plan + run (no rival, fast)
    fireEvent.click(screen.getByRole("button", { name: "Fuel crunch" }));
    fireEvent.change(slider("Animation speed"), { target: { value: "10" } }); fireEvent.change(slider("Slip probability"), { target: { value: "0" } });        // no random slips: the run is deterministic and always ends "Done"
    click(/^Plan$/);
    await waitFor(() => expect(screen.getAllByText(/plan ASTAR: cost/).length).toBeGreaterThan(0), T);
    click(/Run/);
    await waitFor(() => expect(screen.queryByText("Done ✔")).toBeTruthy(), T);
    expect(screen.getAllByText(/delivered parcel/).length).toBeGreaterThan(0);

    // --- route & stops + order constraint
    tab(/Route & stops/); await waitFor(() => expect(screen.getByText("Delivery order constraint")).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: "+ stop 2" }));
    fireEvent.click(screen.getByLabelText(/enforce this order/));
    click(/^Reset$/); click(/^Plan$/);
    await waitFor(() => expect(screen.getAllByText(/plan ASTAR/).length).toBeGreaterThan(0), T);

    // --- compare
    tab(/Compare/); fireEvent.click(screen.getByRole("button", { name: /Compare all planners/ }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "show route" }).length).toBeGreaterThan(3), T);
    fireEvent.click(screen.getAllByRole("button", { name: "show route" })[0]);

    // --- duel
    tab(/Duel/); fireEvent.click(screen.getByRole("button", { name: /Race/ }));
    await waitFor(() => expect(screen.getByText(/Verdict:/)).toBeTruthy(), T);

    // --- heuristic lab
    tab(/Heuristic lab/); fireEvent.click(screen.getByRole("button", { name: "Heuristic table" }));
    await waitFor(() => expect(screen.getAllByText("inadmissible_x3").length).toBeGreaterThan(0), T);
    await waitFor(() => expect((screen.getByRole("button", { name: /Show h\(cell\)/ }) as HTMLButtonElement).disabled).toBe(false), T);
    fireEvent.click(screen.getByRole("button", { name: /Show h\(cell\)/ }));
    await waitFor(() => expect(screen.getByText(/Map overlay: h for an agent/)).toBeTruthy(), T);

    // --- Monte Carlo
    tab(/Monte Carlo/); fireEvent.change(screen.getByText(/runs per point/).querySelector("input")!, { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: /Slip sweep/ }));
    await waitFor(() => expect(screen.getByText(/Cost distribution at slip/)).toBeTruthy(), T);

    // --- rival game lab
    tab(/Rival game/); fireEvent.click(screen.getByRole("button", { name: "Play a game" }));
    await waitFor(() => expect(screen.getByText(/Outcome:/)).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: /Run pruning table/ }));
    await waitFor(() => expect(screen.getByText(/games, slip/)).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: /Tune weights/ }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: "use" }).length).toBeGreaterThan(0), T);

    // --- LLM evaluation tab (single requests run on their own page, /agent)
    tab(/LLM evaluation/); expect(screen.getByRole("button", { name: /Open the LLM Agent page/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Evaluate all 20/ }));
    await waitFor(() => expect(screen.getAllByText(/llm_validated/).length).toBeGreaterThan(0), T);

    // --- history, instance, results
    tab(/History/); expect(screen.getAllByText(/Done ✔|Out of fuel|No route/).length).toBeGreaterThan(0);
    tab(/Instance/); await waitFor(() => expect(screen.getByText("Depot & stops")).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: /Save/ }));
    tab(/Results/); await waitFor(() => expect(screen.getByText(/scenarios per configuration/)).toBeTruthy(), T);

    spy.mockRestore();
    const real = errors.filter((e) => !/not wrapped in act|Warning:/.test(e));
    console.log("console.error calls (excluding act warnings):", real.length, real.slice(0, 3));
    expect(real.length).toBe(0);
  });

  it("rivals, live edits, generation, replay, shortcuts", async () => {
    const errors: any[] = []; const spy = vi.spyOn(console, "error").mockImplementation((...a) => { errors.push(a.map(String).join(" ")); });
    render(<Page />); await waitFor(() => expect(screen.getByText(/API connected/)).toBeTruthy(), T);
    fireEvent.change(slider("Animation speed"), { target: { value: "10" } });
    const finished = () => screen.queryByText("Done ✔") || screen.queryByText("No route") || screen.queryByText("Out of fuel ✖");
    // every rival type must run to a terminal state (done / no route / out of fuel), including slips
    for (const rival of ["chaser", "blocker", "interceptor"]) {
      fireEvent.change(screen.getByLabelText("rival"), { target: { value: rival } }); fireEvent.change(slider("Slip probability"), { target: { value: "0.3" } });
      click(/^Reset$/); click(/Run/); await waitFor(() => expect(finished()).toBeTruthy(), T);
    }
    // replay slider
    const rp = screen.getByLabelText("replay") as HTMLInputElement; fireEvent.change(rp, { target: { value: "3" } }); await waitFor(() => expect(screen.getByText(/step 3\//)).toBeTruthy());
    // history has the three runs
    fireEvent.click(screen.getAllByRole("button", { name: /History/ })[0]); await waitFor(() => expect(screen.getAllByText(/chaser|blocker|interceptor/).length).toBeGreaterThan(2));
    // shortcuts + view toggles
    fireEvent.keyDown(window, { key: "n" }); fireEvent.keyDown(window, { key: "h" }); fireEvent.keyDown(window, { key: "t" }); fireEvent.keyDown(window, { key: "?" });
    await waitFor(() => expect(screen.getByText("What this interface can do")).toBeTruthy()); fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.change(slider("Zoom"), { target: { value: "14" } });

    // live edit: move stop 1 onto a free road cell and paint mud on another
    const inst = await (await fetch("/api/instance")).json(); const N = inst.rows; const canvas = screen.getByLabelText("city map") as HTMLCanvasElement; const cs = canvas.width / N;
    (canvas as any).getBoundingClientRect = () => ({ left: 0, top: 0, width: canvas.width, height: canvas.height, right: canvas.width, bottom: canvas.height });
    const used = new Set([inst.start.join(","), ...inst.stops.map((x: number[]) => x.join(","))]); const roads: number[][] = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (inst.terrain[r][c] === 0 && !used.has(`${r},${c}`)) roads.push([r, c]);
    const at = (rc: number[]) => ({ clientX: (rc[1] + 0.5) * cs, clientY: (rc[0] + 0.5) * cs });
    fireEvent.change(screen.getByLabelText("brush"), { target: { value: "move:stop:0" } }); ptr(canvas, "pointerdown", at(roads[5])); await waitFor(() => expect(screen.getByText("Stop 1 moved")).toBeTruthy(), T);
    fireEvent.change(screen.getByLabelText("brush"), { target: { value: "4" } }); ptr(canvas, "pointerdown", at(roads[9])); ptr(canvas, "pointerup", at(roads[9]));
    await waitFor(async () => { const j = await (await fetch("/api/instance")).json(); expect(j.style[roads[9][0]][roads[9][1]]).toBe(4); }, T);
    ptr(canvas, "pointermove", at(roads[3])); await waitFor(() => expect(screen.getByText(/^\(\d+, \d+\) · /)).toBeTruthy());

    // save + restore scenario through the Instance tab
    fireEvent.click(screen.getAllByRole("button", { name: /Instance/ })[0]); await waitFor(() => expect(screen.getByText("Depot & stops")).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: /Save/ })); await waitFor(() => expect(screen.getByRole("button", { name: "load" })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "load" })); await waitFor(() => expect(screen.getByText(/restored/)).toBeTruthy(), T);

    // generate a new smaller city
    fireEvent.change(slider("Size"), { target: { value: "16" } });          // no Generate button any more: the map follows the slider
    await waitFor(() => expect(screen.getByText(/16×16 grid/)).toBeTruthy(), T);
    click(/^Plan$/); await waitFor(() => expect(screen.getAllByText(/plan ASTAR/).length).toBeGreaterThan(0), T);

    spy.mockRestore(); const real = errors.filter((e) => !/not wrapped in act|Warning:/.test(e)); console.log("errors:", real.length, real.slice(0, 3)); expect(real.length).toBe(0);
  });

  it("viva mode, world, experiments, visit map, session export", async () => {
    const errors: any[] = []; const spy = vi.spyOn(console, "error").mockImplementation((...a) => { errors.push(a.map(String).join(" ")); });
    render(<Page />); await waitFor(() => expect(screen.getByText(/API connected/)).toBeTruthy(), T);
    expect(screen.getByRole("button", { name: "llm settings" }).textContent).toMatch(/Simulated/);
    const viva = async (i: number) => { tab(/Viva mode/); fireEvent.click(screen.getAllByRole("button", { name: /Show me/ })[i]); };
    await viva(0); await waitFor(() => expect(screen.getAllByText("inadmissible_x3").length).toBeGreaterThan(0), T);
    await viva(1); await waitFor(() => expect(screen.getByText(/Cost distribution at slip 0.5/)).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: /Show where the agent travels/ })); await waitFor(() => expect(screen.getByText(/Heat shows where the agent travelled/)).toBeTruthy());
    expect(screen.getByRole("button", { name: /hide visit map/ })).toBeTruthy();
    await viva(2); await waitFor(() => expect(screen.getByText(/games, slip/)).toBeTruthy(), T);
    await viva(3); await waitFor(() => expect(screen.getByText(/aborted \(memory\)/)).toBeTruthy(), T);
    await viva(4); await waitFor(() => expect(screen.getAllByRole("button", { name: "show route" }).length).toBeGreaterThan(3), T);
    await viva(7);                                                       // the LLM demo opens the /agent page (router is mocked here)
    await viva(8); await waitFor(() => expect(screen.getByText(/Speed-up/)).toBeTruthy(), T); expect(screen.getByText("Environment classification")).toBeTruthy();
    await viva(6); await waitFor(() => expect(screen.getByText(/Move-stop-1 brush active/)).toBeTruthy());
    await viva(5); await waitFor(() => expect(screen.getByText(/Fuel \+ rush hour on/)).toBeTruthy()); click(/^Reset$/);

    tab(/Experiments/); fireEvent.change(screen.getByText(/^scenarios/).querySelector("input")!, { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Run experiment" })); await waitFor(() => expect(screen.getByText(/Greedy returned a suboptimal plan/)).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: /Session JSON/ }));

    spy.mockRestore(); const real = errors.filter((e) => !/not wrapped in act|Warning:/.test(e)); console.log("errors:", real.length, real.slice(0, 3)); expect(real.length).toBe(0);
  });

  it("LLM settings dialog: only the free providers, a key is needed before Save & start", async () => {
    const errors: any[] = []; const spy = vi.spyOn(console, "error").mockImplementation((...a) => { errors.push(a.map(String).join(" ")); });
    render(<Page />); await waitFor(() => expect(screen.getByText(/API connected/)).toBeTruthy(), T);
    fireEvent.click(screen.getByRole("button", { name: "llm settings" })); await waitFor(() => expect(screen.getByRole("dialog")).toBeTruthy());
    await waitFor(() => expect(screen.getByRole("option", { name: /Google AI Studio/ })).toBeTruthy());
    for (const n of [/Grok/, /Groq/, /OpenRouter/]) expect(screen.getByRole("option", { name: n })).toBeTruthy();
    expect(screen.queryByRole("option", { name: /Simulated/ })).toBeNull(); expect(screen.queryByRole("option", { name: /Anthropic|OpenAI/ })).toBeNull();      // simulated + paid providers are gone
    const save = screen.getByRole("button", { name: /Save & start/ }) as HTMLButtonElement; expect(save.disabled).toBe(true);                                 // no key yet
    await waitFor(() => expect(screen.getByRole("link", { name: /Get a key/ })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Test connection" })); await waitFor(() => expect(screen.getByText(/no API key for Google AI Studio/)).toBeTruthy(), T);
    fireEvent.change(screen.getByLabelText("api key"), { target: { value: "test-key" } }); await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save); await waitFor(() => expect(screen.getByRole("button", { name: "llm settings" }).textContent).toMatch(/gemini · /));
    spy.mockRestore(); const real = errors.filter((e) => !/not wrapped in act|Warning:/.test(e)); console.log("errors:", real.length, real.slice(0, 3)); expect(real.length).toBe(0);
  });

  it("LLM Agent Studio: run one request, watch the steps, hand the plan over to the map page", async () => {
    const reqs = await (await fetch("/api/requests")).json(); const open = vi.fn();
    render(<AgentStudio requests={reqs} llmCfg={{ provider: "mock", api_key: "", model: "", base_url: "", temperature: 0, remember: false }} llmLabel="simulated model" onSettings={() => {}} onOpenMap={open} />);
    await screen.findByText(/Tools bound to the LLM/); expect((await screen.findAllByText("plan_route")).length).toBeGreaterThan(0); expect(screen.getAllByRole("button", { name: "Run" }).length).toBe(20);
    for (let attempt = 0; attempt < 3 && !screen.queryByRole("button", { name: /Plan on the map/ }); attempt++) {          // the offline model makes seeded mistakes: try again if one run never planned
      fireEvent.click(screen.getAllByRole("button", { name: "Run" })[1]);                                                  // request #2: "Use A* to plan the delivery route."
      await waitFor(() => expect(screen.getByText(/Finished/)).toBeTruthy(), T);
    }
    expect(screen.getAllByText(/Prompt sent to the LLM/).length).toBeGreaterThan(0); expect(screen.getAllByText(/LLM replied/).length).toBeGreaterThan(0); expect(screen.getAllByText(/Validator/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Plan on the map/ })); expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][0]).toHaveProperty("algorithm"); expect(open.mock.calls[0][1]).toBe("plan");
    fireEvent.click(screen.getByRole("button", { name: /Plan & run on the map/ })); expect(open.mock.calls[1][1]).toBe("run");
  });

  it("every twist runs in the UI: fuel, rush_hour, traffic (+ HUD, presets, history)", async () => {
    const errors: any[] = []; const spy = vi.spyOn(console, "error").mockImplementation((...a) => { errors.push(a.map(String).join(" ")); });
    render(<Page />); await waitFor(() => expect(screen.getByText(/API connected/)).toBeTruthy(), T);
    fireEvent.change(slider("Animation speed"), { target: { value: "10" } }); fireEvent.change(screen.getByLabelText("rival"), { target: { value: "none" } });
    const toggle = (n: string) => fireEvent.click(screen.getByRole("button", { name: n }));
    const finished = () => screen.queryByText("Done ✔") || screen.queryByText("No route") || screen.queryByText("Out of fuel ✖");
    for (const tw of ["fuel", "wind_drift", "rush_hour", "traffic"]) {
      toggle(tw); click(/^Reset$/); click(/Run/);
      await waitFor(() => expect(finished()).toBeTruthy(), T);
      toggle(tw);
    }
    // all three together, then the history shows the configuration
    for (const tw of ["fuel", "wind_drift", "traffic"]) toggle(tw);
    click(/^Reset$/); click(/Run/); await waitFor(() => expect(finished()).toBeTruthy(), T);
    fireEvent.click(screen.getAllByRole("button", { name: /History/ })[0]); await waitFor(() => expect(screen.getAllByText(/fuel\+wind_drift\+traffic/).length).toBeGreaterThan(0), T);
    // presets
    for (const p of ["Rush hour", "Fuel crunch", "Interceptor", "Everything on"]) fireEvent.click(screen.getByRole("button", { name: p }));
    // the instance tab lists the twist configuration
    fireEvent.click(screen.getAllByRole("button", { name: /Instance/ })[0]); await waitFor(() => expect(screen.getByText("traffic (our own twist)")).toBeTruthy(), T);
    spy.mockRestore(); const real = errors.filter((e) => !/not wrapped in act|Warning:/.test(e)); console.log("errors:", real.length, real.slice(0, 3)); expect(real.length).toBe(0);
  });
});
