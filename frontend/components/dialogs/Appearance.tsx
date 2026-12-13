"use client";
import { THEMES, ACCENTS, MAP_FILTERS, Appearance, DEFAULT_APPEARANCE, palette, contrast } from "../../lib/themes";

export default function AppearanceDialog({ ap, onChange, onClose }: { ap: Appearance; onChange: (a: Appearance) => void; onClose: () => void }) {
  const set = (p: Partial<Appearance>) => onChange({ ...ap, ...p });
  const dark = typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches;
  const cur = palette(ap, dark).theme, { ac, acfg } = palette(ap, dark);
  const min = Math.min(contrast(cur.fg, cur.bg), contrast(cur.mu, cur.pn), contrast(ac, cur.pn), contrast(acfg, ac));
  const grade = min >= 7 ? "AAA" : min >= 4.5 ? "AA" : "low";
  return (
    <div className="modal" onClick={onClose}>
      <div className="card appear" role="dialog" aria-label="appearance" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: "space-between" }}><h3 style={{ margin: 0 }}>Appearance</h3><span className={`badge ${grade === "low" ? "bad" : "ok"}`} title="Smallest text contrast of this combination (WCAG)">contrast {min.toFixed(1)}:1 · {grade}</span></div>
        <h4>Theme</h4>
        <div className="themes">
          {[{ id: "auto", name: "Auto (system)" } as any, ...THEMES].map((t) => {
            const T = t.id === "auto" ? THEMES.find((x) => x.id === (dark ? "nightshift" : "roadwork"))! : t;
            return (
              <button key={t.id} className={`theme ${ap.theme === t.id ? "sel" : ""}`} aria-label={`theme ${t.name}`} aria-pressed={ap.theme === t.id} onClick={() => set({ theme: t.id })} style={{ background: T.bg, color: T.fg, borderColor: ap.theme === t.id ? "var(--ac)" : T.bd }}>
                <span className="sw" style={{ background: `linear-gradient(135deg, ${T.a1}, ${T.a2})` }}><i style={{ background: T.pn, borderColor: T.bd }} /><i style={{ background: palette({ ...ap, theme: T.id }, dark).ac }} /></span>
                <small>{t.name}</small>
              </button>
            );
          })}
        </div>
        <h4>Accent colour</h4>
        <div className="row" style={{ gap: 8 }}>
          {Object.entries(ACCENTS).map(([id, hex]) => <button key={id} className={`dotbtn ${ap.accent === id ? "sel" : ""}`} aria-label={`accent ${id}`} aria-pressed={ap.accent === id} title={id} onClick={() => set({ accent: id })} style={{ background: hex }} />)}
          <label className="inl" title="Custom colour (auto-adjusted to stay readable)">custom <input type="color" aria-label="custom accent" value={ap.accent.startsWith("#") ? ap.accent : ACCENTS[ap.accent]} onChange={(e) => set({ accent: e.target.value })} style={{ width: 34, height: 28, padding: 0, border: "none", background: "none" }} /></label>
        </div>
        <h4>Look &amp; feel</h4>
        <div className="chips">
          <label className="inl"><input type="checkbox" checked={ap.anim} onChange={(e) => set({ anim: e.target.checked })} /> Animations</label>
          <label className="inl"><input type="checkbox" checked={ap.compact} onChange={(e) => set({ compact: e.target.checked })} /> Compact</label>
        </div>
        <h4>Map filter</h4>
        <div className="chips">{Object.entries(MAP_FILTERS).map(([id, f]) => <button key={id} className={ap.mapFilter === id ? "p" : ""} aria-pressed={ap.mapFilter === id} onClick={() => set({ mapFilter: id })}>{f.label}</button>)}</div>
        <label style={{ marginTop: 8 }}>Map brightness <b>{ap.mapBright.toFixed(2)}</b><input type="range" aria-label="map brightness" min={0.6} max={1.4} step={0.05} value={ap.mapBright} onChange={(e) => set({ mapBright: +e.target.value })} style={{ width: 180 }} /></label>
        <div className="row" style={{ marginTop: 12 }}><button className="p" onClick={onClose}>Done</button><button onClick={() => onChange({ ...DEFAULT_APPEARANCE })}>Reset</button><span className="mu">Saved on this device. Colours are auto-adjusted so text stays readable.</span></div>
      </div>
    </div>
  );
}
