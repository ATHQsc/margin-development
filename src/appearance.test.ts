import { describe, it, expect } from "vitest";
import {
  themes,
  accents,
  defaults,
  normalize,
  effectiveTheme,
  type Appearance,
} from "./appearance";
function luminance(hex: string) {
  const values = hex
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
describe("appearance", () => {
  it("preserves established defaults for v0.1.3 and rejects unsupported saved values", () => {
    expect(normalize(null)).toEqual(defaults);
    expect(defaults).toMatchObject({
      theme: "matte",
      accent: "default",
      motion: "refined",
      system: false,
      reduce: false,
    });
    expect(
      normalize({
        theme: "unexpected",
        dark: "paper",
        light: "nord",
        accent: "invalid",
        system: 1,
        motion: "spin",
      } as unknown as Appearance),
    ).toEqual(defaults);
  });
  it("follows the system only when enabled", () => {
    const p = {
      ...defaults,
      theme: "forest",
      system: true,
      dark: "oled",
      light: "paper",
    } as const;
    expect(effectiveTheme(p, true)).toBe("oled");
    expect(effectiveTheme(p, false)).toBe("paper");
    expect(effectiveTheme({ ...p, system: false }, false)).toBe("forest");
  });
  it("has a complete semantic palette and readable text and accents in all eight themes", () => {
    expect(Object.keys(themes)).toHaveLength(8);
    for (const t of Object.values(themes)) {
      expect(Object.keys(t).sort()).toEqual(Object.keys(themes.matte).sort());
      const light = t.scheme === "light";
      for (const bg of [t.canvas, t.sidebar, t.surface, t.hover]) {
        for (const fg of [t.text, t.secondary])
          expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
        for (const a of [
          t.accent,
          ...Object.values(accents).map((x) => x[Number(light)]),
        ]) {
          expect(contrast(a, bg)).toBeGreaterThanOrEqual(3);
          expect(
            contrast(a, light ? "#ffffff" : "#101113"),
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
