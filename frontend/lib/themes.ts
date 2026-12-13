// Theme engine: 9 themes (+ Auto), 8 accent colours (+ custom), map filters, and WCAG contrast helpers.
// Every theme x accent combination is verified numerically in tests/contrast.test.ts.
export type Theme = { id: string; name: string; mode: "light" | "dark"; bg: string; pn: string; pn2: string; fg: string; mu: string; bd: string; ok: string; bad: string; stage: string; a1: string; a2: string; accent: string };
export const THEMES: Theme[] = [
  // the two house themes: concrete and asphalt, taken from the map's own colours (flat, no gradient wash)
  { id: "roadwork", name: "Roadwork", mode: "light", bg: "#e3e6e1", pn: "#f5f6f3", pn2: "#eaede8", fg: "#171d21", mu: "#46514c", bd: "#bcc2ba", ok: "#14612f", bad: "#a3301c", stage: "#1f2427", a1: "#e3e6e1", a2: "#e3e6e1", accent: "sign" },
  { id: "nightshift", name: "Night shift", mode: "dark", bg: "#14181a", pn: "#1c2226", pn2: "#242b30", fg: "#eaede8", mu: "#a9b3ad", bd: "#3a4349", ok: "#74de90", bad: "#f4a08c", stage: "#0e1113", a1: "#14181a", a2: "#14181a", accent: "sign" },
  { id: "daylight", name: "Daylight", mode: "light", bg: "#eef1f5", pn: "#ffffff", pn2: "#f6f8fb", fg: "#1b2430", mu: "#4b5a6d", bd: "#d5dbe3", ok: "#166534", bad: "#b91c1c", stage: "#0b1220", a1: "#dbeafe", a2: "#ede9fe", accent: "blue" },
  { id: "paper", name: "Paper", mode: "light", bg: "#f5efe0", pn: "#fffaf0", pn2: "#f3ead3", fg: "#2b2a26", mu: "#5c5648", bd: "#ded2b4", ok: "#166534", bad: "#b42318", stage: "#1c1a14", a1: "#fde68a", a2: "#fbcfe8", accent: "orange" },
  { id: "rose", name: "Rosé", mode: "light", bg: "#fdf2f5", pn: "#ffffff", pn2: "#fbe8ee", fg: "#3b1d29", mu: "#6b4456", bd: "#f0cdd8", ok: "#166534", bad: "#b91c1c", stage: "#2a1220", a1: "#fbcfe8", a2: "#fde68a", accent: "pink" },
  { id: "slate", name: "Slate Night", mode: "dark", bg: "#0d1320", pn: "#161f2f", pn2: "#1b2638", fg: "#e6ebf2", mu: "#9fb0c6", bd: "#2a3649", ok: "#4ade80", bad: "#f87171", stage: "#0b1220", a1: "#1e3a8a", a2: "#4c1d95", accent: "blue" },
  { id: "midnight", name: "Midnight", mode: "dark", bg: "#05060f", pn: "#0e1020", pn2: "#14172c", fg: "#e8eaff", mu: "#a3a8d0", bd: "#262a4d", ok: "#4ade80", bad: "#fb7185", stage: "#02030a", a1: "#312e81", a2: "#581c87", accent: "violet" },
  { id: "ocean", name: "Ocean", mode: "dark", bg: "#06222b", pn: "#0b3140", pn2: "#0f3b4d", fg: "#e3f6fb", mu: "#9cc7d6", bd: "#1d5568", ok: "#4ade80", bad: "#fca5a5", stage: "#041a21", a1: "#0e7490", a2: "#1e3a8a", accent: "teal" },
  { id: "forest", name: "Forest", mode: "dark", bg: "#0c1a12", pn: "#13281b", pn2: "#183321", fg: "#e6f5ea", mu: "#a1c4ab", bd: "#28503a", ok: "#86efac", bad: "#fca5a5", stage: "#08130d", a1: "#14532d", a2: "#365314", accent: "green" },
  { id: "sunset", name: "Sunset", mode: "dark", bg: "#1c1012", pn: "#2a171a", pn2: "#351d21", fg: "#fdeee6", mu: "#d4aaa0", bd: "#5a2f33", ok: "#86efac", bad: "#fda4af", stage: "#140a0c", a1: "#9a3412", a2: "#831843", accent: "orange" },
  { id: "contrast", name: "High contrast", mode: "dark", bg: "#000000", pn: "#0a0a0a", pn2: "#141414", fg: "#ffffff", mu: "#e0e0e0", bd: "#8a8a8a", ok: "#00ff6a", bad: "#ff6b6b", stage: "#000000", a1: "#1a1a1a", a2: "#1a1a1a", accent: "gold" },
];
export const ACCENTS: Record<string, string> = { sign: "#0b6b4f", blue: "#2563eb", violet: "#7c3aed", teal: "#0d9488", green: "#16a34a", orange: "#ea580c", pink: "#db2777", red: "#dc2626", gold: "#ca8a04" };
export const MAP_FILTERS: Record<string, { label: string; css: string }> = {
  none: { label: "Natural", css: "" }, vivid: { label: "Vivid", css: "saturate(1.35) contrast(1.05)" }, soft: { label: "Soft", css: "saturate(.8) brightness(1.05)" },
  warm: { label: "Warm", css: "sepia(.28) saturate(1.1)" }, cool: { label: "Cool", css: "hue-rotate(-14deg) saturate(1.1)" }, mono: { label: "Mono", css: "grayscale(1) contrast(1.1)" }, punch: { label: "High contrast", css: "contrast(1.3) saturate(1.2)" },
};
export type Appearance = { theme: string; accent: string; glass: boolean; anim: boolean; compact: boolean; mapFilter: string; mapBright: number };
export const DEFAULT_APPEARANCE: Appearance = { theme: "roadwork", accent: "red", glass: false, anim: true, compact: true, mapFilter: "soft", mapBright: 1.4 };

// ---- colour maths (WCAG 2.1) ----
export const hexToRgb = (h: string): [number, number, number] => { const s = h.replace("#", ""); const f = s.length === 3 ? s.split("").map((c) => c + c).join("") : s; return [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)]; };
export const rgbToHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const luminance = (h: string) => { const [r, g, b] = hexToRgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const la = luminance(a), lb = luminance(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); };
function toHsl(h: string): [number, number, number] { const [r, g, b] = hexToRgb(h).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [hh * 60, s, l]; }
function fromHsl(h: number, s: number, l: number) { const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255); }
/** Nudge an accent lighter (dark themes) or darker (light themes) until it reads at >= 4.5:1 on the theme's backgrounds. */
export function fixAccent(hex: string, t: Theme, min = 4.5): string {
  const ok = (c: string) => [t.bg, t.pn, t.pn2].every((bg) => contrast(c, bg) >= min); if (ok(hex)) return hex;
  const [h, s, l0] = toHsl(hex); let l = l0; for (let i = 0; i < 60; i++) { l += t.mode === "dark" ? 0.015 : -0.015; l = Math.max(0.03, Math.min(0.97, l)); const c = fromHsl(h, s, l); if (ok(c)) return c; } return t.mode === "dark" ? "#ffffff" : "#000000";
}
export const textOn = (bg: string) => (contrast("#ffffff", bg) >= contrast("#000000", bg) ? "#ffffff" : "#000000");
export const accentHex = (a: string) => (a.startsWith("#") ? a : ACCENTS[a] || ACCENTS.blue);
export function resolveTheme(id: string, prefersDark: boolean): Theme { const real = id === "auto" ? (prefersDark ? "nightshift" : "roadwork") : id; return THEMES.find((t) => t.id === real) || THEMES[0]; }
/** Everything the UI needs for one theme + accent (also used by the numeric test). */
export function palette(ap: Appearance, prefersDark = false) { const t = resolveTheme(ap.theme, prefersDark), ac = fixAccent(accentHex(ap.accent), t); return { theme: t, ac, acfg: textOn(ac) }; }
export function applyAppearance(ap: Appearance) {
  if (typeof document === "undefined") return; const dark = typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches; const { theme: t, ac, acfg } = palette(ap, dark), st = document.documentElement.style;
  const vars: Record<string, string> = { "--bg": t.bg, "--pn": t.pn, "--pn2": t.pn2, "--fg": t.fg, "--mu": t.mu, "--bd": t.bd, "--ok": t.ok, "--bad": t.bad, "--stage": t.stage, "--a1": t.a1, "--a2": t.a2, "--ac": ac, "--acfg": acfg, "--shadow": t.mode === "dark" ? "0 8px 28px rgba(0,0,0,.55)" : "0 8px 28px rgba(23,29,33,.22)" };       // used by dialogs only: the page itself is flat
  Object.entries(vars).forEach(([k, v]) => st.setProperty(k, v));
  const el = document.documentElement; el.setAttribute("data-theme", t.id); el.setAttribute("data-mode", t.mode); el.setAttribute("data-glass", ap.glass ? "on" : "off"); el.setAttribute("data-anim", ap.anim ? "on" : "off"); el.setAttribute("data-compact", ap.compact ? "on" : "off"); el.style.colorScheme = t.mode;
}
export const mapFilterCss = (ap: Appearance) => [MAP_FILTERS[ap.mapFilter]?.css || "", ap.mapBright !== 1 ? `brightness(${ap.mapBright})` : ""].filter(Boolean).join(" ") || "none";
