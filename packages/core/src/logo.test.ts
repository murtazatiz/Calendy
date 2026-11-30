import { describe, expect, it } from "vitest";
import { LOGO, logoPalette, logoSvg, logoTilePalette } from "./logo";
import { colours } from "./tokens";

const inside = (x: number, y: number) =>
  x >= LOGO.box.x && y >= LOGO.box.y && x <= LOGO.box.x + LOGO.box.size && y <= LOGO.box.y + LOGO.box.size;

describe("logo mark (D-101)", () => {
  it("has eight days, with the tick in place of the bottom-right block", () => {
    expect(LOGO.days).toHaveLength(8);
    const tick = LOGO.tick.points.split(" ").map((p) => p.split(",").map(Number));
    const blockLeft = Math.min(...tick.map(([x]) => x)) - LOGO.tick.width / 2;
    const blockTop = Math.min(...tick.map(([, y]) => y)) - LOGO.tick.width / 2;
    // No day sits under the tick.
    for (const d of LOGO.days) {
      const clear = d.x + LOGO.day.size <= blockLeft || d.y + LOGO.day.size <= blockTop;
      expect(clear, `day at ${d.x},${d.y}`).toBe(true);
    }
  });

  it("keeps every part on the page, below the header", () => {
    const headerBottom = LOGO.box.y + LOGO.headerHeight;
    for (const d of LOGO.days) {
      expect(inside(d.x, d.y) && inside(d.x + LOGO.day.size, d.y + LOGO.day.size)).toBe(true);
      expect(d.y).toBeGreaterThan(headerBottom);
    }
    for (const [x, y] of LOGO.tick.points.split(" ").map((p) => p.split(",").map(Number))) {
      expect(inside(x - LOGO.tick.width / 2, y - LOGO.tick.width / 2)).toBe(true);
      expect(inside(x + LOGO.tick.width / 2, y + LOGO.tick.width / 2)).toBe(true);
    }
  });

  it("takes its colours from the shared design colours", () => {
    expect(logoPalette(colours.light).page).toBe(colours.light.logoPage);
    expect(logoPalette(colours.dark).tick).toBe(colours.dark.logoTick);
    expect(logoTilePalette(colours.light).tile).toBe(colours.light.accent);
  });

  it("draws in colour, or in one colour with the details cut out", () => {
    const colour = logoSvg({ palette: logoPalette(colours.light), title: "Calendy" });
    expect(colour).toContain(`fill="${colours.light.logoHeader}"`);
    expect(colour).toContain('aria-label="Calendy"');
    expect(colour).not.toContain("mask");

    const mono = logoSvg({ mono: "#ffffff" });
    expect(mono).toContain("<mask");
    expect(mono).toContain('aria-hidden="true"');
    expect(mono.match(/fill="#ffffff"/g)).toHaveLength(1);
  });

  it("fills the canvas by default, and can sit smaller on a tile", () => {
    // Where the mark's left and right edges land on the 100-unit canvas.
    const edges = (svg: string) => {
      const [, t, k] = svg.match(/translate\(([-\d.]+) [-\d.]+\) scale\(([\d.]+)\)/)!.map(Number);
      return [t + LOGO.box.x * k, t + (LOGO.box.x + LOGO.box.size) * k].map((v) => Math.round(v * 100) / 100);
    };
    expect(edges(logoSvg({ palette: logoPalette(colours.light) }))).toEqual([0, 100]);
    const tile = logoSvg({ palette: logoTilePalette(colours.light), background: colours.light.accent, radius: 0.225, scale: 0.6 });
    expect(tile).toContain(`<rect x="0" y="0" width="100" height="100" rx="22.5" fill="${colours.light.accent}"/>`);
    expect(edges(tile)).toEqual([20, 80]);
  });

  it("asks for exactly one of a palette or a mono colour", () => {
    expect(() => logoSvg({})).toThrow();
    expect(() => logoSvg({ palette: logoPalette(colours.light), mono: "#000" })).toThrow();
  });
});
