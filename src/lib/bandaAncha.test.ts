import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Broadband } from "./api/bandaAncha";
import {
  adslStory,
  broadbandDescription,
  broadbandMonths,
  broadbandProvinces,
  broadbandTitle,
  broadbandYears,
  fibreExtremes,
  fibreOvertakesAdsl,
  formatFineMillions,
  formatMillions,
  formatRate,
  formatShare,
  formatThousands,
  provincesTogether,
  shareOf,
  totalLines,
} from "./bandaAncha";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";

const published: Broadband = JSON.parse(readFileSync("public/data/banda-ancha.json", "utf8"));

const sample: Broadband = {
  ...published,
  months: ["2024-11", "2024-12", "2025-01", "2025-02", "2025-03"],
  spain: {
    fibre: [null, 40, 60, 80, 90],
    adsl: [70, 50, 40, 5, null],
    cable: [10, 10, 10, 10, 10],
    other: [null, null, 1, 1, 1],
  },
  provinces: {
    "11": { fibre: 60, adsl: null, cable: 40, other: null, rate: 35.65 },
    "05": { fibre: 270, adsl: null, cable: null, other: 30, rate: 44.4 },
  },
};

describe("the lines of fixed broadband", () => {
  it("rounds the figures, with their unit", () => {
    expect(formatMillions(18_514_909)).toBe("18,5 millones");
    expect(formatFineMillions(88_977)).toBe("0,09");
    expect(formatThousands(143_121)).toBe("143.000");
    expect(formatShare(91.6)).toBe("92 %");
    expect(formatRate(40.84)).toBe("41");
  });

  it("gives the share of each technology over the lines there are, and none to a missing one", () => {
    const months = broadbandMonths(sample);
    expect(totalLines(months[1])).toBe(100);
    expect(shareOf(months[1], "fibre")).toBe(40);
    expect(shareOf(months[0], "fibre")).toBeNull();
    expect(shareOf(months[4], "adsl")).toBeNull();
  });

  it("takes the December of each year and the last month, once", () => {
    expect(broadbandYears(sample).map((m) => m.month)).toEqual(["2024-12", "2025-03"]);
    const december = { ...sample, months: sample.months.slice(0, 2) };
    expect(broadbandYears(december).map((m) => m.month)).toEqual(["2024-12"]);
  });

  it("finds when fibre overtook ADSL for good, and the end of ADSL", () => {
    expect(fibreOvertakesAdsl(sample)).toBe("2025-01");
    expect(fibreOvertakesAdsl({ ...sample, spain: { ...sample.spain, adsl: [70, 50, 70, 5, 100] } })).toBeNull();
    expect(adslStory(sample)).toEqual({ peak: { month: "2024-11", lines: 70 }, last: { month: "2025-02", lines: 5 } });
  });

  it("orders the provinces by name and keeps the two measures apart", () => {
    const provinces = broadbandProvinces(sample);
    expect(provinces).toEqual([
      { code: "05", name: "Ávila", fibre: 90, cable: null, rate: 44.4, lines: 300 },
      { code: "11", name: "Cádiz", fibre: 60, cable: 40, rate: 35.65, lines: 100 },
    ]);
    expect(fibreExtremes(provinces)).toMatchObject({ low: { name: "Cádiz" }, high: { name: "Ávila" } });
    // Weighted by their lines: 330 out of 400, not the average of 60 and 90.
    expect(provincesTogether(sample)).toEqual({ fibre: 82.5, lines: 400 });
    expect(broadbandProvinces(published)).toHaveLength(52);
  });

  it("has a title and a description that fit in Google, with its month", () => {
    expect(broadbandTitle.length).toBeLessThanOrEqual(MAX_TITLE);
    for (let i = 1; i <= 12; i++) {
      const text = broadbandDescription({ ...sample, months: [...sample.months.slice(0, 4), `2027-${String(i).padStart(2, "0")}`] });
      expect(text.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
      expect(text).toContain("de 2027");
    }
    expect(broadbandDescription(undefined).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });
});
