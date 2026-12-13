// Fonts, self-hosted from npm so they work offline: IBM Plex Sans for text, Plex Sans Condensed for headings and big numbers, Plex Mono for code.
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans-condensed/600.css";
import "@fontsource/ibm-plex-sans-condensed/700.css";
import "@fontsource/ibm-plex-mono/400.css";
// Design system: tokens -> base -> map app -> LLM agent page
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/app.css";
import "../styles/agent.css";
import "../styles/tower.css";
import "../styles/tower-shell.css";
import "../styles/appswitch.css";
import "../styles/start.css";
import "../styles/motion.css";
import { PwaProvider } from "../lib/pwa";
import { NavProgress, OfflineBanner, InstallPrompt } from "../components/pwa/PwaUi";
import { NetBanner, Warmup } from "../components/pwa/NetUi";

export const metadata = {
  title: "CityPilot: An Autonomous AI Delivery Agent Under Uncertainty and Competition",
  description: "CS-370 AI project: delivery agent, fleet scheduling, delay risk and an LLM dispatcher.",
  manifest: "/manifest.webmanifest",
  applicationName: "CityPilot",
  appleWebApp: { capable: true, title: "CityPilot", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: "/logo.svg", type: "image/svg+xml" }, { url: "/favicon.ico" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }] },
  formatDetection: { telephone: false },
  other: { "mobile-web-app-capable": "yes" },
};
export const viewport = { themeColor: "#1f2a5a", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en">{process.env.NEXT_PUBLIC_API_BASE ? <head><link rel="preconnect" href={process.env.NEXT_PUBLIC_API_BASE} crossOrigin="" /><link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_API_BASE} /></head> : null}<body><PwaProvider><NavProgress /><OfflineBanner /><NetBanner /><Warmup />{children}<InstallPrompt /></PwaProvider></body></html>);
}
