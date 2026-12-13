// The network layer: cache, retry, timeout, stale-if-error, invalidation. fetch is replaced by a stub in every test.
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { netFetch, clearNetCache, configureNet, NetError } from "../lib/net";

const realFetch = globalThis.fetch;
const ok = (data: any) => Promise.resolve(new Response(JSON.stringify(data), { status: 200 }));
beforeEach(() => { clearNetCache(); configureNet({ backoffMs: 1, timeoutMs: 80, retries: 2, persist: false }); });
afterEach(() => { globalThis.fetch = realFetch; });

describe("network layer", () => {
  it("serves a repeat GET from the cache (one request for two calls)", async () => {
    const f = vi.fn(() => ok({ a: 1 })); globalThis.fetch = f as any;
    expect(await netFetch("/x", "/api/requests")).toEqual({ a: 1 });
    expect(await netFetch("/x", "/api/requests")).toEqual({ a: 1 });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("shares one request between identical calls in flight", async () => {
    const f = vi.fn(() => new Promise((r) => setTimeout(() => r(new Response("{\"v\":2}")), 20))); globalThis.fetch = f as any;
    const [a, b] = await Promise.all([netFetch("/x", "/api/instance"), netFetch("/x", "/api/instance")]);
    expect(a).toEqual(b); expect(f).toHaveBeenCalledTimes(1);
  });
  it("retries a failed GET and then succeeds", async () => {
    let n = 0; globalThis.fetch = vi.fn(() => (++n < 3 ? Promise.reject(new TypeError("net")) : ok({ done: true }))) as any;
    expect(await netFetch("/x", "/api/group")).toEqual({ done: true }); expect(n).toBe(3);
  });
  it("does not retry a 4xx answer", async () => {
    const f = vi.fn(() => Promise.resolve(new Response("{}", { status: 422 }))); globalThis.fetch = f as any;
    await expect(netFetch("/x", "/api/group")).rejects.toMatchObject({ kind: "http", status: 422 });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("never repeats a POST that changes things", async () => {
    const f = vi.fn(() => Promise.reject(new TypeError("net"))); globalThis.fetch = f as any;
    await expect(netFetch("/x", "/api/game/play", { a: 1 })).rejects.toBeInstanceOf(NetError);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("caches a planning POST with the same input and retries it", async () => {
    let n = 0; const f = vi.fn(() => (++n === 1 ? Promise.reject(new TypeError("net")) : ok({ cost: 180 }))); globalThis.fetch = f as any;
    expect(await netFetch("/x", "/api/plan", { algo: "astar" })).toEqual({ cost: 180 });
    expect(await netFetch("/x", "/api/plan", { algo: "astar" })).toEqual({ cost: 180 });
    expect(f).toHaveBeenCalledTimes(2);                         // 1 failure + 1 success, the second call came from the cache
    await netFetch("/x", "/api/plan", { algo: "ucs" }); expect(f).toHaveBeenCalledTimes(3);
  });
  it("cuts a hung request with a clear timeout message", async () => {
    configureNet({ retries: 0 });
    globalThis.fetch = ((_u: any, init: any) => new Promise((_r, rej) => init.signal.addEventListener("abort", () => rej(Object.assign(new Error("a"), { name: "AbortError" }))))) as any;
    await expect(netFetch("/x", "/api/group")).rejects.toMatchObject({ kind: "timeout" });
  });
  it("shows the last saved answer when the network fails (stale if error)", async () => {
    globalThis.fetch = (() => ok({ v: "old" })) as any;
    await netFetch("/x", "/api/requests", undefined, { ttlMs: 1 });
    await new Promise((r) => setTimeout(r, 5));
    globalThis.fetch = (() => Promise.reject(new TypeError("net"))) as any;
    expect(await netFetch("/x", "/api/requests", undefined, { ttlMs: 1 })).toEqual({ v: "old" });
  });
  it("forgets saved answers after the city or names change", async () => {
    const f = vi.fn(() => ok({ g: 1 })); globalThis.fetch = f as any;
    await netFetch("/x", "/api/instance"); await netFetch("/x", "/api/instance");
    expect(f).toHaveBeenCalledTimes(1);
    await netFetch("/x", "/api/instance/generate", { size: 20 });
    await netFetch("/x", "/api/instance"); expect(f).toHaveBeenCalledTimes(3);
  });
});
