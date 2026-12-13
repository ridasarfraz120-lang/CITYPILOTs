"use client";
import { startNetWatch } from "./net";
import { startBackend } from "./backend";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
type Ctx = {
  canInstall: boolean; installed: boolean; ios: boolean; online: boolean; updateReady: boolean;
  install: () => Promise<"accepted" | "dismissed" | "unavailable">; applyUpdate: () => void;
  saved: { ok: number; total: number } | null;
  promptOpen: boolean; openPrompt: () => void; closePrompt: (forever?: boolean) => void;
};
const C = createContext<Ctx>({ canInstall: false, installed: false, ios: false, online: true, updateReady: false, install: async () => "unavailable", applyUpdate: () => {}, saved: null, promptOpen: false, openPrompt: () => {}, closePrompt: () => {} });
export const usePwa = () => useContext(C);

const DISMISS_KEY = "cp-pwa-dismissed";          // ISO date or "never"
/** pages saved in advance so the app opens even with a weak connection */
const WARM_PAGES = ["/start", "/", "/agent", "/tower"];

/** Registers the service worker, reloads once when a new deploy takes over, and pre-saves the main pages. */
function startServiceWorker(onUpdate: () => void) {
  const sw = navigator.serviceWorker;
  const hadController = !!sw.controller;
  let reloading = false;
  const reload = () => {
    if (reloading) return;
    const ae = document.activeElement as HTMLElement | null;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !document.hidden) { onUpdate(); return; }   // never wipe a form
    try { const last = Number(sessionStorage.getItem("cp-reload-at") || 0); if (Date.now() - last < 20000) return; sessionStorage.setItem("cp-reload-at", String(Date.now())); } catch {}
    reloading = true; location.reload();
  };
  const onCtl = () => { if (hadController) reload(); };
  sw.addEventListener("controllerchange", onCtl);
  let reg: ServiceWorkerRegistration | undefined;
  const warm = () => {
    if (!navigator.onLine || !reg?.active) return;
    const build = process.env.NEXT_PUBLIC_BUILD_ID || "x";
    try { if (localStorage.getItem("cp-warm") === build && localStorage.getItem("cp-saved")) return; localStorage.setItem("cp-warm", build); } catch {}
    reg.active.postMessage({ type: "WARM", urls: WARM_PAGES });
  };
  sw.register("/sw.js", { updateViaCache: "none" }).then((r) => { reg = r; r.update().catch(() => {}); sw.ready.then(() => setTimeout(warm, 1200)); }).catch(() => {});
  const check = () => { if (navigator.onLine) reg?.update().catch(() => {}); };
  const vis = () => { if (!document.hidden) check(); };
  document.addEventListener("visibilitychange", vis); window.addEventListener("online", check);
  const every = setInterval(check, 10 * 60_000);
  return () => { sw.removeEventListener("controllerchange", onCtl); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", check); clearInterval(every); };
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [evt, setEvt] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [online, setOnline] = useState(true);
  const [updateReady, setUpdateReady] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [saved, setSaved] = useState<{ ok: number; total: number } | null>(null);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    setInstalled(standalone);
    const ua = navigator.userAgent;
    setIos(/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1));
    setOnline(navigator.onLine);
    const onBip = (e: Event) => { e.preventDefault(); setEvt(e as BIPEvent); };
    const onInstalled = () => { setInstalled(true); setEvt(null); try { localStorage.setItem(DISMISS_KEY, "never"); } catch {} };
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("beforeinstallprompt", onBip); window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    startBackend();
    try { const s = localStorage.getItem("cp-saved"); if (s) setSaved(JSON.parse(s)); } catch {}
    const onMsg = (e: MessageEvent) => { if (e.data?.type === "WARM_DONE") { const v = { ok: e.data.saved, total: e.data.total }; setSaved(v); try { localStorage.setItem("cp-saved", JSON.stringify(v)); } catch {} } };
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", onMsg);
    const stopNet = startNetWatch();
    let stop = () => {};
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") stop = startServiceWorker(() => setUpdateReady(true));
    // first visit: offer the install card after a short delay; ask again after 7 days unless "never"
    let timer: any;
    if (!standalone) {
      let d: string | null = null; try { d = localStorage.getItem(DISMISS_KEY); } catch {}
      const due = !d || (d !== "never" && Date.now() - new Date(d).getTime() > 7 * 86400_000);
      if (due) timer = setTimeout(() => setPromptOpen(true), 4500);
    }
    return () => { stop(); stopNet(); if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", onMsg); clearTimeout(timer); window.removeEventListener("beforeinstallprompt", onBip); window.removeEventListener("appinstalled", onInstalled); window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);

  const install = useCallback(async () => {
    if (!evt) return "unavailable" as const;
    await evt.prompt(); const { outcome } = await evt.userChoice; setEvt(null); return outcome;
  }, [evt]);
  const closePrompt = useCallback((forever = false) => { setPromptOpen(false); try { localStorage.setItem(DISMISS_KEY, forever ? "never" : new Date().toISOString()); } catch {} }, []);
  const value = useMemo<Ctx>(() => ({ canInstall: !!evt && !installed, installed, ios, online, updateReady, saved, install, applyUpdate: () => location.reload(), promptOpen, openPrompt: () => setPromptOpen(true), closePrompt }), [evt, installed, ios, online, updateReady, saved, install, promptOpen, closePrompt]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
