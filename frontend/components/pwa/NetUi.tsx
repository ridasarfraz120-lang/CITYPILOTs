"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { useBackend, chooseMode, recheckLocal, dismissNote, LOCAL, CLOUD } from "../../lib/backend";
import { usePwa } from "../../lib/pwa";
import { useNet, ping, setLite, clearNetCache } from "../../lib/net";
import Icon from "../ui/Icon";

const ago = (t: number) => { const s = Math.max(1, Math.round((Date.now() - t) / 1000)); return s < 90 ? `${s} s ago` : s < 5400 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
const LABEL = { good: "Online", slow: "Slow connection", waking: "Waking the server", offline: "Offline" } as const;

/** Header button: connection quality at a glance, details and controls in a small panel. */
export function NetBadge() {
  const n = useNet(); const be = useBackend(); const pwa = usePwa();
  const [open, setOpen] = useState(false);
  const [test, setTest] = useState<string>("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", h); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);
  const run = async () => { setTest("Testing…"); const ms = await ping(); setTest(ms === null ? "No answer from the server" : `Answered in ${ms} ms`); };
  let lite: string | null = null; try { lite = localStorage.getItem("cp-lite"); } catch {}
  const mode = lite === "1" ? "on" : lite === "0" ? "off" : "auto";
  return (
    <div className="netbox" ref={box}>
      <button className={"adot " + n.level} onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={`Connection: ${LABEL[n.level]}`} title="Connection details">
        <i />{LABEL[n.level]}{n.level === "good" && n.latency ? <small>{n.latency} ms</small> : null}{n.lite ? <em>lite</em> : null}{be.where !== "same" ? <em className={"where " + be.where}>{be.where === "local" ? "this PC" : "cloud"}</em> : null}
      </button>
      {open && (
        <div className="netpop" role="dialog" aria-label="Connection details">
          <b>{LABEL[n.level]}</b>
          <dl>
            <dt>Server</dt><dd>{be.where === "local" ? "this PC (" + new URL(LOCAL).host + ")" : be.where === "cloud" ? "cloud (" + new URL(CLOUD).host + ")" : "same site"}</dd>
            <dt>Response time</dt><dd>{n.latency ? `${n.latency} ms (average)` : "not measured yet"}</dd>
            <dt>Pages saved</dt><dd>{pwa.saved ? `${pwa.saved.ok} of ${pwa.saved.total} for offline` : "saving…"}</dd>
            <dt>Saved answers</dt><dd>{n.cached} in memory{n.stale ? `, showing saved data from ${ago(n.stale)}` : ""}</dd>
          </dl>
          {be.where !== "same" && (
            <div className="netrow"><span>Server</span>
              <div className="seg">{(["auto", "local", "cloud"] as const).map((m) => <button key={m} className={be.mode === m ? "on" : ""} onClick={async () => { await chooseMode(m); }}>{m === "local" ? "this PC" : m}</button>)}</div>
            </div>
          )}
          {be.where !== "same" && <small className="nethint">Auto looks for a CityPilot server on this PC first (instant, works without internet) and uses the cloud server if none is running. {be.localFound ? "A server on this PC was found." : "No server on this PC right now."} <a href="#" onClick={(e) => { e.preventDefault(); recheckLocal(); }}>{be.checking ? "Checking…" : "Check again"}</a></small>}
          <div className="netrow"><span>Lite mode</span>
            <div className="seg">{(["auto", "on", "off"] as const).map((m) => <button key={m} className={mode === m ? "on" : ""} onClick={() => { setLite(m === "auto" ? null : m === "on"); setOpen(false); setTimeout(() => setOpen(true), 0); }}>{m}</button>)}</div>
          </div>
          <small className="nethint">Lite mode turns off animations and background loading to save data on a weak connection. Auto switches it on for 2G or a phone data saver.</small>
          <div className="netacts"><button onClick={run}>Test connection</button><button onClick={() => { clearNetCache(); setTest("Saved data cleared"); }}>Clear saved data</button></div>
          {test && <small className="nettest">{test}</small>}
        </div>
      )}
    </div>
  );
}

/** Top message when the connection is weak: tells the person what is happening instead of a silent wait. */
export function NetBanner() {
  const n = useNet(); const be = useBackend();
  const [busy, setBusy] = useState(false);
  const msg = n.stale ? `Showing saved data from ${ago(n.stale)}. Trying to reconnect.`
    : n.level === "waking" ? "Waking the server. The first request after a quiet period can take up to 30 seconds."
    : n.level === "slow" && n.pending > 0 ? "Slow connection. Requests are retried automatically."
    : null;
  if (be.note && be.where !== "same") return <div className="netbanner local" role="status"><Icon name="chip" size={15} />{be.note}<button onClick={dismissNote}>OK</button></div>;
  if (be.mode === "auto" && be.where === "cloud" && be.localFound) return <div className="netbanner local" role="status"><Icon name="chip" size={15} />A CityPilot server was found on this PC. Use it for faster planning?<button onClick={() => chooseMode("local").then(() => location.reload())}>Use this PC</button></div>;
  if (!msg || !n.online) return null;
  const retry = async () => { setBusy(true); await ping(); setBusy(false); };
  return <div className={"netbanner" + (n.stale ? " stale" : "")} role="status"><Icon name={n.stale ? "cloud" : "clock"} size={15} />{msg}{n.stale && <button onClick={retry} disabled={busy}>{busy ? "…" : "Retry"}</button>}</div>;
}

/** After the page is idle and the connection is good, load the data the other screens need so they open instantly. */
export function Warmup() {
  const n = useNet();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !n.online || n.lite || n.level === "slow" || n.level === "offline") return;
    done.current = true;
    const go = () => { for (const p of ["/api/instance", "/api/requests", "/api/tower/overview", "/api/tower/dispatch/requests", "/api/llm/providers"]) api(p).catch(() => {}); };
    const w: any = window; const id = w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 4000 }) : setTimeout(go, 2500);
    return () => { w.cancelIdleCallback ? w.cancelIdleCallback(id) : clearTimeout(id); };
  }, [n.online, n.lite, n.level]);
  return null;
}
