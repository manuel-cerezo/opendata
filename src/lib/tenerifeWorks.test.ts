import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { TenerifeWorks } from "./api/captaciones";
import { HM3_PER_YEAR, lastCommonYear, monthName, roundFlow, workDots, worksSummary } from "./tenerifeWorks";
import { ISLAND_SHAPES, pathBox } from "./spainMap";

const works: TenerifeWorks = JSON.parse(readFileSync("public/data/captaciones-tenerife.json", "utf8"));

const fake = (galleries: [number, number][], wells: [number, number][]): TenerifeWorks => ({
  ...works,
  totals: {
    galerias: galleries.map(([year, flow]) => ({ year, flow, working: 500 })),
    pozos: wells.map(([year, flow]) => ({ year, flow, working: 140 })),
  },
});

describe("galerías y pozos de Tenerife", () => {
  it("redondea los caudales a cientos o decenas", () => {
    expect([4276, 2765.5, 1510.5, 845, 0.4].map(roundFlow)).toEqual(["4300", "2800", "1500", "850", "0"]);
    expect(HM3_PER_YEAR).toBeCloseTo(0.0315, 4);
    expect(monthName("2025-08")).toBe("agosto de 2025");
  });

  it("usa el último año que tienen las galerías y los pozos a la vez", () => {
    expect(lastCommonYear(fake([[2000, 1], [2005, 1], [2022, 1]], [[2000, 1], [2005, 1]]))).toBe(2005);
  });

  it("resume el dato publicado con cifras redondas", () => {
    const year = lastCommonYear(works);
    const [first, second] = worksSummary(works);
    expect(first).toMatch(new RegExp(`^En ${year}, las \\d+ galerías y los \\d+ pozos que daban agua sacaban, de media, unos \\d+ litros por segundo: unos \\d+ hm³ en un año\\.$`));
    expect(second).toMatch(/^Las galerías dan un \d+ % (menos|más) que en 1985\./);
  });

  it("cuenta la bajada de las galerías y el máximo de los pozos", () => {
    const summary = worksSummary(fake([[1985, 5188.8], [2022, 2765.5]], [[1985, 1436.4], [2000, 2192.2], [2022, 1510.5]]));
    expect(summary).toEqual([
      "En 2022, las 500 galerías y los 140 pozos que daban agua sacaban, de media, unos 4300 litros por segundo: unos 135 hm³ en un año.",
      "Las galerías dan un 47 % menos que en 1985. Los pozos llegaron a su máximo en 2000, con unos 2200 l/s, y en 2022 sacaban unos 1500.",
    ]);
    expect(worksSummary(fake([[1985, 100], [2022, 120]], [[1985, 50], [2022, 90]]))[1]).toBe(
      "Las galerías dan un 20 % más que en 1985. Los pozos nunca habían sacado tanta agua como en 2022.",
    );
  });

  it("sitúa todas las obras dentro de la demarcación, con las pequeñas encima", () => {
    const dots = workDots(works);
    expect(dots).toHaveLength(works.counts.galerias + works.counts.pozos + works.counts.manantiales);
    const box = pathBox(ISLAND_SHAPES.find((s) => s.code === "124")!.d);
    for (const d of dots) {
      expect(d.x).toBeGreaterThan(box.x);
      expect(d.x).toBeLessThan(box.x + box.width);
      expect(d.y).toBeGreaterThan(box.y);
      expect(d.y).toBeLessThan(box.y + box.height);
    }
    expect(dots[0].radius).toBeGreaterThanOrEqual(dots.at(-1)!.radius);
    expect(dots.filter((d) => d.kind === "manantial").every((d) => !d.flowing)).toBe(true);
  });
});
