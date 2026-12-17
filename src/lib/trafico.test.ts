import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RoadDeaths } from "./api/trafico";
import { MAX_DESCRIPTION } from "./pagesSeo";
import { changeText, dayText, lastMonth, provinceRows, shortChange, trafficDescription, trafficTitle, yearlyDeaths } from "./trafico";

const data = JSON.parse(readFileSync("public/data/trafico.json", "utf8")) as RoadDeaths;

describe("changeText and shortChange", () => {
  it("give the percentage only when the year before had more than 100, as the DGT", () => {
    expect(changeText({ previous: 1089, current: 1015 }, "en 2025")).toBe("74 menos que en 2025 (−7 %)");
    expect(changeText({ previous: 18, current: 25 }, "en 2025")).toBe("7 más que en 2025");
    expect(changeText({ previous: 5, current: 5 }, "en 2025")).toBe("los mismos que en 2025");
    expect(shortChange({ previous: 227, current: 282 })).toBe("+24 %");
    expect(shortChange({ previous: 38, current: 18 })).toBe("−20");
    expect(shortChange({ previous: 0, current: 0 })).toBe("0");
  });
});

describe("dates", () => {
  it("writes the day in words", () => {
    expect(dayText("2026-12-16")).toBe("16 de diciembre de 2026");
    expect(dayText("2027-01-01", false)).toBe("1 de enero");
  });

  it("knows if the last month is complete", () => {
    expect(lastMonth({ ...data, until: "2026-12-16" })).toEqual({ month: 11, complete: false });
    expect(lastMonth({ ...data, until: "2027-02-28" })).toEqual({ month: 1, complete: true });
  });
});

describe("the published file", () => {
  it("has a title and a description that fit in Google", () => {
    expect(trafficTitle(data)).toMatch(/^Muertos en carretera en \d{4}: \d+/);
    expect(trafficDescription(data).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(trafficDescription(data)).toMatch(/^\d+ muertos en las carreteras interurbanas/);
  });

  it("has every whole year since 1993, without the current one", () => {
    const years = yearlyDeaths(data);
    expect(years[0].year).toBe(1993);
    expect(years.at(-1)!.year).toBe(data.year - 1);
    expect(years.every((y, i) => i === 0 || y.year === years[i - 1].year + 1)).toBe(true);
  });

  it("has the 52 provinces, adding up to Spain", () => {
    const rows = provinceRows(data);
    expect(rows).toHaveLength(52);
    expect(rows.reduce((a, p) => a + p.deaths.current, 0)).toBe(data.spain.deaths.current);
    expect(rows.reduce((a, p) => a + p.yearbookDeaths, 0)).toBe(data.yearbook.deaths.at(-1));
  });
});
