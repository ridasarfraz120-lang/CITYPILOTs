"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { usePwa } from "../../lib/pwa";
import Icon from "../ui/Icon";

/** Thin gradient bar at the top that starts when a link is clicked, so page changes always feel instant. */
export function NavProgress() {
  const path = usePathname();
  const [w, setW] = useState(0);
  const timer = useRef<any>(null);
  const stop = () => { clearInterval(timer.current); setW(100); setTimeout(() => setW(0), 280); };
  const start = () => { clearInterval(timer.current); setW(12); timer.current = setInterval(() => setW((x) => (x < 85 ? x + (90 - x) * 0.12 : x)), 120); setTimeout(() => setW((x) => (x && x < 100 ? 0 : x)), 10000); };
  useEffect(() => { stop(); }, [path]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.(".appsw nav button")) { start(); return; }       // the part switcher uses router.push
      const a = t?.closest?.("a") as HTMLAnchorElement | null;
      if (!a || !a.href || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname === location.pathname) return;
      start();
    };
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("click", click, true); clearInterval(timer.current); };
  }, []);
  return <div aria-hidden className="navprog" style={{ opacity: w ? 1 : 0 }}><i style={{ width: `${w}%` }} /></div>;
}

/** Banner when the phone or laptop has no connection. */
export function OfflineBanner() {
  const { online } = usePwa();
  const [show, setShow] = useState(false);
  useEffect(() => { if (!online) setShow(true); else { const t = setTimeout(() => setShow(false), 1800); return () => clearTimeout(t); } }, [online]);
  if (!show) return null;
  return <div className={"offbanner" + (online ? " back" : "")} role="status"><Icon name={online ? "check" : "warn"} size={16} />{online ? "Back online" : "You are offline. Saved pages still open, planning needs the server."}</div>;
}

/** Install card (Chrome/Edge/Android prompt, iPhone instructions) and the update toast. */
export function InstallPrompt() {
  const p = usePwa();
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); const r = await p.install(); setBusy(false); if (r === "accepted") p.closePrompt(true); };
  return (
    <>
      {p.updateReady && <button className="updtoast" onClick={p.applyUpdate}><Icon name="replan" size={16} />New version ready. Tap to update.</button>}
      {p.promptOpen && !p.installed && (
        <div className="pwacard" role="dialog" aria-label="Install CityPilot">
          <span className="pwaglow" />
          <button className="pwax" onClick={() => p.closePrompt(false)} aria-label="Close">×</button>
          <div className="pwahead"><img src="/icons/icon-192.png" alt="" width={56} height={56} /><div><b>Install CityPilot</b><small>The delivery control tower, like a real app</small></div></div>
          <ul>
            <li><i style={{ background: "#fbbf24" }}>⚡</i>Opens instantly from your home screen or desktop</li>
            <li><i style={{ background: "#34d399" }}>☁</i>Saved pages open even with a weak connection</li>
            <li><i style={{ background: "#a78bfa" }}>⛶</i>Full screen for the live demo and projector</li>
          </ul>
          {p.canInstall ? <button className="pwago" onClick={go} disabled={busy}>{busy ? "Installing…" : "Install app"}</button>
            : p.ios ? <div className="pwahow"><b>To install on iPhone or iPad:</b><span>1. Tap the Share button in Safari</span><span>2. Choose “Add to Home Screen”</span></div>
            : <div className="pwahow"><span>Open the browser menu (⋮ or the install icon in the address bar) and choose “Install app”.</span></div>}
          <div className="pwafoot"><button onClick={() => p.closePrompt(false)}>Not now</button><button onClick={() => p.closePrompt(true)}>Don’t ask again</button></div>
        </div>
      )}
    </>
  );
}
