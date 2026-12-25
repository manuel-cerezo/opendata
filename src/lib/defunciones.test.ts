import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { referenceYears, sameWeekIn, weekDates, weeksIn } from "@/constants/deaths";
import type { WeeklyDeaths } from "./api/defunciones";
import {
  PLACES,
  SPAIN,
  againstMean,
  deathWeeks,
  deathsDescription,
  deathsTitle,
  headlineWeek,
  outOfRange,
  placeBySlug,
  farAbove,
  shortWeekText,
  positionOf,
  usualFor,
  weekRangeText,
  yearSoFar,
} from "./defunciones";
import { weekMonday } from "./api/eurostat";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";

const published: WeeklyDeaths = JSON.parse(readFileSync("public/data/defunciones.json", "utf8"));

/** Weeks from 2018 to `last`, with 1000 deaths more or less depending on the year. */
function sample(last: [number, number], valueOf: (year: number, week: number) => number | null): WeeklyDeaths {
  const weeks: string[] = [];
  const spain: (number | null)[] = [];
  for (let year = 2018; year <= last[0]; year++) {
    for (let week = 1; week <= (year === last[0] ? last[1] : weeksIn(year)); week++) {
      weeks.push(`${year}-W${String(week).padStart(2, "0")}`);
      spain.push(valueOf(year, week));
    }
  }
  return { ...published, weeks, spain, communities: {}, nonResident: [] };
}

describe("the years of the comparison", () => {
  it("are the five before, without 2020 and 2021", () => {
    expect(referenceYears(2026)).toEqual([2019, 2022, 2023, 2024, 2025]);
    expect(referenceYears(2025)).toEqual([2018, 2019, 2022, 2023, 2024]);
    expect(referenceYears(2027)).toEqual([2022, 2023, 2024, 2025, 2026]);
  });

  it("know which ones have 53 weeks, and what to use when they don't", () => {
    expect([2015, 2020, 2026, 2032].map(weeksIn)).toEqual([53, 53, 53, 53]);
    expect([2018, 2019, 2021, 2022, 2023, 2024, 2025, 2027].map(weeksIn)).toEqual(Array(8).fill(52));
    expect(sameWeekIn(2025, 49)).toBe("2025-W49");
    expect(sameWeekIn(2025, 53)).toBe("2026-W01");
    expect(sameWeekIn(2026, 53)).toBe("2026-W53");
    // The same dates: from 28 December to 3 January, and from 29 December to 4 January.
    expect(weekDates("2026-W53")).toEqual({ start: "2026-12-28", end: "2027-01-03" });
    expect(weekDates("2026-W01")).toEqual({ start: "2025-12-29", end: "2026-01-04" });
  });

  it("give the same Mondays as the rest of the site", () => {
    for (const code of ["2020-W53", "2021-W01", "2024-W10", "2026-W49"]) {
      const [year, week] = code.split("-W").map(Number);
      expect(weekDates(code).start).toBe(weekMonday(year, week).toISOString().slice(0, 10));
    }
  });
});

describe("what is usual", () => {
  // 2019 → 1019, 2022 → 1022… and the pandemic, far above.
  const data = sample([2026, 49], (year) => (year === 2020 || year === 2021 ? 9000 : 1000 + (year - 2000)));

  it("is the average and the range of the five years, never of 2020 or 2021", () => {
    expect(usualFor(data, data.spain, data.weeks.length - 1)).toEqual({ mean: 1022.6, min: 1019, max: 1025 });
  });

  it("compares week 53 with the first week of the following year", () => {
    const long = sample([2026, 53], (year, week) => (week === 1 ? 2000 : 1000 + (year - 2000)));
    expect(usualFor(long, long.spain, long.weeks.length - 1)).toEqual({ mean: 2000, min: 2000, max: 2000 });
  });

  it("is missing, and not a zero, when a year has no figure", () => {
    const gap = sample([2026, 49], (year, week) => (year === 2023 && week === 49 ? null : 1000));
    expect(usualFor(gap, gap.spain, gap.weeks.length - 1)).toBeNull();
    const last = deathWeeks(gap, SPAIN).at(-1)!;
    expect(last).toMatchObject({ usual: null, position: null });
  });

  it("includes both ends of the range", () => {
    const usual = { mean: 10, min: 8, max: 12 };
    expect([7, 8, 12, 13].map((v) => positionOf(v, usual))).toEqual(["below", "within", "within", "above"]);
  });

  it("says the difference in percent, or in people when they are few", () => {
    expect(againstMean(1030, { mean: 1000, min: 0, max: 0 })).toBe("un 3,0 % más que la media");
    expect(againstMean(970, { mean: 1000, min: 0, max: 0 })).toBe("un 3,0 % menos que la media");
    expect(againstMean(1000, { mean: 1000.2, min: 0, max: 0 })).toBe("lo mismo que la media");
    expect(againstMean(15, { mean: 9.6, min: 0, max: 0 })).toBe("5 más que la media");
    expect(againstMean(10, { mean: 9.6, min: 0, max: 0 })).toBe("lo mismo que la media");
  });
});

describe("the headline", () => {
  it("skips the last two weeks, still without all their deaths", () => {
    const data = sample([2026, 49], (year, week) => (year === 2026 && week > 47 ? 1 : 1000));
    const weeks = deathWeeks(data, SPAIN);
    expect(weeks).toHaveLength(52);
    expect(weeks.filter((w) => !w.settled).map((w) => w.code)).toEqual(["2026-W48", "2026-W49"]);
    expect(headlineWeek(weeks)?.code).toBe("2026-W47");
    // Nor do they count as weeks below the others.
    expect(outOfRange(weeks)).toEqual({ total: 50, above: 0, below: 0 });
  });

  it("adds up the year in the same number of weeks", () => {
    const data = sample([2026, 49], (year) => (year === 2026 ? 1100 : 1000));
    expect(yearSoFar(data, SPAIN, "2026-W47")).toEqual({
      year: 2026,
      weeks: 47,
      deaths: 47 * 1100,
      usual: { mean: 47_000, min: 47_000, max: 47_000 },
    });
    // In January it would say the same as the week.
    expect(yearSoFar(data, SPAIN, "2026-W03")).toBeNull();
  });

  it("writes the dates of the week, with both years at New Year's Eve", () => {
    expect(weekRangeText(weekDates("2026-W47"))).toBe("del 16 al 22 de noviembre de 2026");
    expect(weekRangeText(weekDates("2026-W44"))).toBe("del 26 de octubre al 1 de noviembre de 2026");
    expect(weekRangeText(weekDates("2026-W53"))).toBe("del 28 de diciembre de 2026 al 3 de enero de 2027");
  });
});

describe("the table and the odd weeks", () => {
  it("writes the week in short", () => {
    expect(shortWeekText(weekDates("2026-W47"))).toBe("16 – 22 nov 2026");
    expect(shortWeekText(weekDates("2026-W49"))).toBe("30 nov – 6 dic 2026");
    expect(shortWeekText(weekDates("2026-W01"))).toBe("29 dic 2025 – 4 ene 2026");
  });

  it("points out a week with more than twice the deaths of any other year", () => {
    const data = sample([2026, 49], (year, week) => (year === 2026 && week === 31 ? 2001 : year === 2026 && week === 32 ? 1900 : 1000));
    expect(farAbove(deathWeeks(data, SPAIN)).map((w) => w.code)).toEqual(["2026-W31"]);
  });
});

describe("the places", () => {
  it("are the 19 communities and cities, all with their series", () => {
    expect(PLACES).toHaveLength(19);
    for (const { code, slug } of PLACES) {
      expect(published.communities[code!], slug).toHaveLength(published.weeks.length);
      expect(slug).toMatch(/^[a-z-]+$/);
    }
    expect(placeBySlug("castilla-la-mancha").inside).toBe("en Castilla-La Mancha");
    expect(placeBySlug("comunidad-de-madrid").inside).toBe("en la Comunidad de Madrid");
    expect(placeBySlug("narnia")).toBe(SPAIN);
    expect(placeBySlug(null)).toBe(SPAIN);
  });
});

describe("the title and the description", () => {
  it("fit in the results of a search", () => {
    expect(deathsTitle.length).toBeLessThanOrEqual(MAX_TITLE);
    for (const data of [published, undefined]) expect(deathsDescription(data).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(deathsDescription(published)).toMatch(/^En la semana del /);
  });
});
