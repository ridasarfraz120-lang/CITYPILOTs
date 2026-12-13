// Server choice: this PC first, cloud as fallback, automatic switch when the local server stops.
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const realFetch = globalThis.fetch;
const ping = (app = "citypilot") => Promise.resolve(new Response(JSON.stringify({ ok: true, app })));
async function load() {
  vi.resetModules(); vi.stubEnv("NEXT_PUBLIC_API_BASE", "https://api.example.app"); localStorage.clear();
  return await import("../lib/backend");
}
beforeEach(() => { localStorage.clear(); });
afterEach(() => { globalThis.fetch = realFetch; vi.unstubAllEnvs(); });

describe("server choice", () => {
  it("uses the server on this PC when it answers", async () => {
    globalThis.fetch = vi.fn(() => ping()) as any;
    const b = await load(); await b.ensureBackend();
    expect(b.getBackend().where).toBe("local"); expect(b.currentBase()).toBe("http://127.0.0.1:8000");
  });
  it("uses the cloud when nothing answers on this PC", async () => {
    globalThis.fetch = vi.fn(() => Promise.reject(new TypeError("refused"))) as any;
    const b = await load(); await b.ensureBackend();
    expect(b.getBackend().where).toBe("cloud"); expect(b.currentBase()).toBe("https://api.example.app");
  });
  it("ignores another program that happens to answer on port 8000", async () => {
    globalThis.fetch = vi.fn(() => ping("something-else")) as any;
    const b = await load(); await b.ensureBackend();
    expect(b.getBackend().where).toBe("cloud");
  });
  it("cloud-only mode never looks at this PC", async () => {
    const f = vi.fn(() => ping()); globalThis.fetch = f as any;
    const b = await load(); localStorage.setItem("cp-backend", "cloud"); await b.ensureBackend();
    expect(b.getBackend().where).toBe("cloud"); expect(f).not.toHaveBeenCalled();
  });
  it("switches to the cloud when the local server stops", async () => {
    globalThis.fetch = vi.fn(() => ping()) as any;
    const b = await load(); await b.ensureBackend();
    expect(b.failoverToCloud()).toBe(true);
    expect(b.getBackend().where).toBe("cloud"); expect(b.getBackend().note).toMatch(/stopped/);
  });
  it("does nothing when the site and its API share one host", async () => {
    vi.resetModules(); vi.stubEnv("NEXT_PUBLIC_API_BASE", "");
    const f = vi.fn(() => ping()); globalThis.fetch = f as any;
    const b = await import("../lib/backend"); await b.ensureBackend();
    expect(b.getBackend().where).toBe("same"); expect(f).not.toHaveBeenCalled();
  });
});
