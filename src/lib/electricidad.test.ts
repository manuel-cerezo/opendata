import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SOURCES as SCRIPT_SOURCES } from "../../scripts/electricidad.mjs";
import type { Electricity } from "./api/electricidad";
import { SOURCES, bySize, electricityDescription, electricityTitle, formatPoints, pointsText } from "./electricidad";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";

const data: Electricity = JSON.parse(readFileSync("public/data/electricidad.json", "utf8"));

describe("the sources", () => {
  it("are the ones of the script, in the same order", () => {
    expect(SOURCES.map((s) => [s.key, s.renewable])).toEqual(SCRIPT_SOURCES.map((s) => [s.key, s.renewable]));
  });

  it("are sorted by size, with their share", () => {
    const week = { total: 100, mix: { ...Object.fromEntries(SOURCES.map((s) => [s.key, 5])), nuclear: 40, eolica: 25 } } as never;
    const [first, second] = bySize(week);
    expect([first.key, first.share, second.key]).toEqual(["nuclear", 40, "eolica"]);
  });
});

describe("pointsText", () => {
  it("compares two percentages in points", () => {
    expect(pointsText(45.5, 41.2)).toBe("5 puntos más que");
    expect(pointsText(45.5, 46.6)).toBe("1 punto menos que");
    expect(pointsText(45.5, 45.9)).toBe("lo mismo que");
    // As the rounded figures: 46 % and 46 %.
    expect(pointsText(45.5, 46.1)).toBe("lo mismo que");
    expect(formatPoints(45.5, 41.2)).toBe("+5 puntos");
    expect(formatPoints(40, 46)).toBe("−6 puntos");
    expect(formatPoints(45.5, 45.9)).toBe("igual");
  });
});

describe("the title and description", () => {
  it("fit in the results of Google", () => {
    expect(electricityTitle(data).length).toBeLessThan(MAX_TITLE);
    expect(electricityDescription(data).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(electricityTitle(data)).toContain(`${Math.round(data.weeks.at(-1)!.renewable)} % renovable`);
  });
});
