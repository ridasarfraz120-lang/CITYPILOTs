const fs = require("fs");
const path = require("path");
// One id per deploy. It is baked into the site and written into public/sw.js, so every deploy is a new service-worker version
// and installed apps pick it up and reload by themselves.
const BUILD_ID = process.env.CP_BUILD_ID || (process.env.CP_BUILD_ID = (process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40));
try {
  const tpl = fs.readFileSync(path.join(__dirname, "scripts", "sw.template.js"), "utf8");
  fs.writeFileSync(path.join(__dirname, "public", "sw.js"), tpl.replace(/__BUILD_ID__/g, BUILD_ID));
} catch (e) { console.warn("could not write public/sw.js:", e.message); }

/**  Local dev: `npm run dev` proxies /api, /figures and /tables to the FastAPI backend (API_URL, default http://127.0.0.1:8000).
 *  Vercel / production: set NEXT_PUBLIC_API_BASE=https://<your-railway-domain>; the browser then calls the backend directly (CORS is enabled there).
 */
const API = process.env.API_URL || "http://127.0.0.1:8000";
module.exports = {
  reactStrictMode: false,
  env: { NEXT_PUBLIC_BUILD_ID: BUILD_ID },
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }, { key: "Service-Worker-Allowed", value: "/" }] },
      { source: "/manifest.webmanifest", headers: [{ key: "Content-Type", value: "application/manifest+json" }] },
      { source: "/citymap.js", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] },
      { source: "/logo.svg", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }] },
      { source: "/icons/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, immutable" }] },
    ];
  },
  experimental: { proxyTimeout: 300000 },        // long server jobs (Monte Carlo, batch LLM evaluation)
  async rewrites() {
    if (process.env.NEXT_PUBLIC_API_BASE) return [];            // UI talks to the API directly
    return [
      { source: "/api/:path*", destination: `${API}/api/:path*` },
      { source: "/figures/:path*", destination: `${API}/figures/:path*` },
      { source: "/tables/:path*", destination: `${API}/tables/:path*` },
    ];
  },
};
