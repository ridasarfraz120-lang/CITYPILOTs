import { describe, it, expect } from "vitest";
import { THEMES, ACCENTS, palette, contrast, DEFAULT_APPEARANCE } from "../lib/themes";

// WCAG 2.1: >= 4.5:1 for normal text, >= 7:1 for body text (AAA).
describe("every theme x accent is readable", () => {
  const rows: string[] = [];
  for (const t of THEMES) for (const a of Object.keys(ACCENTS)) {
    it(`${t.id} + ${a}`, () => {
      const { theme: th, ac, acfg } = palette({ ...DEFAULT_APPEARANCE, theme: t.id, accent: a });
      const checks: [string, number, number][] = [
        ["text on page", contrast(th.fg, th.bg), 7], ["text on card", contrast(th.fg, th.pn), 7], ["text on inner card", contrast(th.fg, th.pn2), 7],
        ["muted on card", contrast(th.mu, th.pn), 4.5], ["muted on page", contrast(th.mu, th.bg), 4.5], ["muted on inner", contrast(th.mu, th.pn2), 4.5],
        ["accent on card", contrast(ac, th.pn), 4.5], ["accent on page", contrast(ac, th.bg), 4.5], ["accent on inner", contrast(ac, th.pn2), 4.5],
        ["button text on accent", contrast(acfg, ac), 4.5], ["ok on card", contrast(th.ok, th.pn), 4.5], ["bad on card", contrast(th.bad, th.pn), 4.5], ["ok on page", contrast(th.ok, th.bg), 4.5], ["bad on page", contrast(th.bad, th.bg), 4.5],
      ];
      for (const [name, v, min] of checks) { rows.push(`${t.id}/${a}/${name}=${v.toFixed(2)}`); expect(v, `${t.id}+${a}: ${name} = ${v.toFixed(2)} < ${min}`).toBeGreaterThanOrEqual(min); }
    });
  }
  it("there are 11 themes and 9 accents", () => { expect(THEMES.length).toBe(11); expect(Object.keys(ACCENTS).length).toBe(9); });
});
