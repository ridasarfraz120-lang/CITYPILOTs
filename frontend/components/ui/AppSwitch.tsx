"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Icon from "./Icon";
import Logo from "./Logo";
import { usePwa } from "../../lib/pwa";
import { NetBadge } from "../pwa/NetUi";

export const PARTS = [
  { path: "/start", key: "home", icon: "screen", label: "Home", sub: "What is where", color: "#6366f1" },
  { path: "/agent", key: "agent", icon: "brain", label: "① LLM Agent", sub: "20 commands in plain language", color: "#14b8a6" },
  { path: "/", key: "planner", icon: "map", label: "② Planning dashboard", sub: "Plan and run on the map", color: "#f97316" },
  { path: "/tower", key: "tower", icon: "truck", label: "③ Control Tower", sub: "Fleet, risk, rival, dispatcher", color: "#8b5cf6" },
];

/** The same three-part switcher on every page, so it is always clear which part you are in. */
export default function AppSwitch() {
  const router = useRouter(); const path = usePathname() || "/"; const pwa = usePwa();
  useEffect(() => { for (const p of ["/start", "/", "/agent", "/tower"]) router.prefetch?.(p); }, [router]);
  return (
    <div className="appsw">
      <div className="abrand"><Logo size={26} /><span>CityPilot · CS-370</span></div>
      <nav aria-label="parts of the project">
        {PARTS.map((p) => <button key={p.key} className={path === p.path ? "on" : ""} aria-current={path === p.path ? "page" : undefined} style={{ ["--c" as any]: p.color }} onClick={() => router.push(p.path)}>
          <span className="ai"><Icon name={p.icon} size={17} /></span><span className="at"><b>{p.label}</b><small>{p.sub}</small></span></button>)}
      </nav>
      <div className="atools">
        <NetBadge />
        {!pwa.installed && <button className="ainstall" onClick={() => (pwa.canInstall ? pwa.install() : pwa.openPrompt())} title="Install CityPilot as an app"><Icon name="screen" size={15} /><span className="itxt">Install app</span></button>}
      </div>
    </div>
  );
}
