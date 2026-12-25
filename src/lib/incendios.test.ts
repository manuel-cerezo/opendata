import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { BurnedArea } from "./api/incendios";
import {
  againstMean,
  burnedFigures,
  burnedWeekText,
  burnedWeeks,
  cumulativeSeries,
  firesDescription,
  formatHa,
  pastYears,
  roundHa,
  squareSide,
  worstWeeks,
} from "./incendios";
import { MAX_DESCRIPTION } from "./pagesSeo";

const published: BurnedArea = JSON.parse(readFileSync("public/data/incendios.json", "utf8"));

const year = (weeks: number[], rest = 0) => {
  const all = Array.from({ length: 52 }, (_, i) => weeks[i] ?? 0);
  return { total: all.reduce((a, b) => a + b, 0) + rest, weeks: all };
};
/** Three weeks of 2009, after three years. */
const data: BurnedArea = {
  ...published,
  year: 2009,
  until: "2009-01-21",
  weeks: [1_000, 20_000, 3_000],
  history: { 2006: year([0, 0, 30_000, 5_000]), 2007: year([0, 6_000, 0, 0, 90_000], 700), 2008: year([600]) },
};

describe("the figures", () => {
  it("compares with the same weeks of the years before, not with whole years", () => {
    expect(pastYears(data)[1]).toEqual({ year: 2007, soFar: 6_000, total: 96_700 });
    const figures = burnedFigures(data);
    expect(figures).toMatchObject({ total: 24_000, mean: 12_200, comparable: true, underMean: 2, span: "2006 a 2008" });
    expect(figures.ahead.map((y) => y.year)).toEqual([2006]);
  });

  it("doesn't compare in the first weeks, when hardly anything burns", () => {
    expect(burnedFigures({ ...data, weeks: [1_000], until: "2009-01-07" }).comparable).toBe(false);
  });

  it("puts the comparison into words", () => {
    expect(againstMean(302_131, 94_827)).toBe("3,2 veces la media");
    expect(againstMean(140, 100)).toBe("un 40 % más que la media");
    expect(againstMean(60, 100)).toBe("un 40 % menos que la media");
    expect(againstMean(101, 100)).toBe("casi lo mismo que la media");
    expect(againstMean(0, 100)).toBe("un 100 % menos que la media");
  });

  it("rounds in the text and not in the tables", () => {
    expect([302_131, 94_827, 2_749, 347, 36, 0].map(roundHa)).toEqual(["302.000", "95.000", "2700", "350", "36", "0"]);
    expect(formatHa(302_131)).toBe("302.131");
    // 3.021 km².
    expect(squareSide(302_131)).toBe(55);
  });
});

describe("the weeks", () => {
  it("adds them up, with the average of each one", () => {
    expect(burnedWeeks(data)[1]).toEqual({ week: 2, area: 20_000, mean: 2_000, cumulative: 21_000 });
    expect(burnedWeekText(2026, 29)).toBe("del 16 al 22 de julio");
  });

  it("finds the fewest with more than half of the total", () => {
    expect(worstWeeks(data)?.weeks.map((w) => w.week)).toEqual([2]);
    expect(worstWeeks({ ...data, weeks: [400, 0, 100] })).toBeNull();
  });

  it("leaves the weeks to come blank in the chart, not at zero", () => {
    const series = cumulativeSeries(data);
    expect(series.current.slice(0, 5)).toEqual([1_000, 21_000, 24_000, null, null]);
    expect(series.previous.at(-1)).toBe(600);
    expect(series.mean).toHaveLength(52);
    expect(series.ends.at(-1)).toBe("2009-12-30");
  });
});

describe("the description", () => {
  it("fits, and says that it's an estimate", () => {
    for (const d of [published, data, { ...data, weeks: [0] }, undefined]) {
      expect(firesDescription(d).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
      expect(firesDescription(d)).toMatch(/satélite/);
    }
    expect(firesDescription({ ...data, weeks: [0] })).toBe(firesDescription(undefined));
    expect(firesDescription(data)).toBe(
      "Unas 24.000 hectáreas quemadas en España en 2009 hasta el 21 de enero, 2 veces la media desde 2006. Estimación por satélite de EFFIS.",
    );
  });
});
