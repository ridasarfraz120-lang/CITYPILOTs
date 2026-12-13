import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import GroupDialog from "../components/dialogs/GroupDialog";

const set = (el: HTMLElement, v: string) => fireEvent.change(el, { target: { value: v } });
describe("Group dialog (real API)", () => {
  afterEach(() => cleanup());
  it("edit, add, remove, validate and save names + CMS IDs", async () => {
    const original = (await (await fetch("/api/group")).json()).members; let saved = 0;
    await fetch("/api/group", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ members: [{ name: "Ali Khan", cms: "123456" }, { name: "Sara Ahmed", cms: "234567" }, { name: "Omar Raza", cms: "345678" }], persist: false, regenerate: false }) });   // start from 3 members whatever earlier tests left behind
    render(<GroupDialog onClose={() => {}} onSaved={() => { saved++; }} />);
    await screen.findByLabelText("member 3 name");                                   // 3 members loaded from the backend
    const save = screen.getByRole("button", { name: /^Save$/ }) as HTMLButtonElement;
    // do not write backend/data/group.json or rebuild the city in a test run
    fireEvent.click(screen.getByLabelText(/Save to backend/)); fireEvent.click(screen.getByLabelText(/Regenerate the instance/));
    // validation is live
    set(screen.getByLabelText("member 1 cms"), "12"); await waitFor(() => expect(screen.getByText(/CMS ID must be 4-12 digits/)).toBeTruthy()); expect(save.disabled).toBe(true);
    // remove a member -> only 2 -> blocked
    fireEvent.click(screen.getByLabelText("remove member 3")); await waitFor(() => expect(screen.queryByLabelText("member 3 name")).toBeNull()); expect(screen.queryByText(/members are allowed/)).toBeNull();   // 1 to 4 members are valid now
    // add one back and fill in real values
    fireEvent.click(screen.getByLabelText("add member"));
    set(screen.getByLabelText("member 1 name"), "Ali Khan"); set(screen.getByLabelText("member 1 cms"), "123456");
    set(screen.getByLabelText("member 3 name"), "Sara Ahmed"); set(screen.getByLabelText("member 3 cms"), "234567");
    set(screen.getByLabelText("member 3 name"), "Omar Raza"); set(screen.getByLabelText("member 3 cms"), "345678");
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save); await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Saved/)); expect(saved).toBe(1);
    // the backend now stamps every output with the new names
    const inst = await (await fetch("/api/instance")).json(); expect(inst.stamp).toContain("Ali Khan (123456)"); expect(inst.stamp).toContain("Omar Raza (345678)");
    expect(screen.getByText(/source: runtime/)).toBeTruthy();
    // put the original names back (in memory only) so the other test files see the instance as before
    await fetch("/api/group", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ members: original, persist: false, regenerate: false }) });
  });

  it("first-run welcome mode: Asjid and Ibrahim pre-filled, Add new member, Next: choose the LLM", async () => {
    const original = (await (await fetch("/api/group")).json()).members; let closed = 0; render(<GroupDialog welcome onClose={() => { closed++; }} onSaved={() => {}} />);
    await screen.findByText(/Welcome. Enter your group/); const n1 = (await screen.findByLabelText("member 1 name")) as HTMLInputElement; expect(n1.value).toBe("Asjid Siddique"); expect((screen.getByLabelText("member 1 cms") as HTMLInputElement).value).toBe("511847");
    expect((screen.getByLabelText("member 2 name") as HTMLInputElement).value).toBe("Ibrahim Masood"); expect((screen.getByLabelText("member 2 cms") as HTMLInputElement).value).toBe("511880");
    expect(screen.queryByLabelText("member 3 name")).toBeNull(); expect(screen.queryByText(/Skip for now/)).toBeNull();          // two members pre-filled, no skip
    fireEvent.click(screen.getByLabelText(/Save to backend/)); fireEvent.click(screen.getByLabelText(/Regenerate the instance/));   // do not write files / rebuild the instance in a test run
    fireEvent.click(screen.getByLabelText("add member")); set(screen.getByLabelText("member 3 name"), "Sara Ahmed"); set(screen.getByLabelText("member 3 cms"), "234567");
    const save = screen.getByRole("button", { name: /Next: choose the LLM/ }) as HTMLButtonElement; await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save); await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Saved/)); await waitFor(() => expect(closed).toBe(1));
    await fetch("/api/group", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ members: original, persist: false, regenerate: false }) });
  });
});
