// jsdom test setup: real FastAPI backend on :8000, fake canvas, real public/citymap.js
import { vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

const realFetch = (globalThis as any).fetch;
(globalThis as any).fetch = (url: string, opts?: any) => realFetch(url.startsWith("http") ? url : `http://127.0.0.1:8000${url}`, opts);

const ctxHandler: ProxyHandler<any> = {
  get: (t, k) => (k in t ? t[k] : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}),
  set: (t, k, v) => { t[k] = v; return true; },
};
(HTMLCanvasElement.prototype as any).getContext = function () { return new Proxy({}, ctxHandler); };
(HTMLCanvasElement.prototype as any).toBlob = function (cb: any) { cb(new Blob(["x"])); };
(URL as any).createObjectURL = () => "blob:test";
(HTMLElement.prototype as any).requestFullscreen = () => {};
(HTMLAnchorElement.prototype as any).click = function () {};      // downloads (blob: links) would trigger jsdom "navigation not implemented"

// load the real map renderer exactly like <Script src="/citymap.js"> does
const src = fs.readFileSync(path.join(__dirname, "../public/citymap.js"), "utf8");
new Function("window", "document", src + "\n;")(window, document);

vi.mock("next/script", async () => {
  const React = await import("react");
  return { default: (p: any) => { React.useEffect(() => { p.onLoad?.(); p.onReady?.(); }, []); return null; } };
});

// the pages use next/navigation (router.push to /agent): there is no Next app router in unit tests
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }), usePathname: () => "/", useSearchParams: () => new URLSearchParams() }));
