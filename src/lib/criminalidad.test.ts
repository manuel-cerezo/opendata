import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CRIME_TYPES, MIN_CASES } from "@/constants/crime";
import type { KnownCrime } from "./api/criminalidad";
import {
  CRIME_PLACES,
  SPAIN_PLACE,
  crimeAndPeople,
  crimeByProvince,
  crimeByType,
  crimeDescription,
  crimeFigures,
  crimeSeries,
  formatChange,
  formatRate,
  monthsText,
  placeBySlug,
  roundCases,
} from "./criminalidad";
import { MAX_DESCRIPTION } from "./pagesSeo";

const published: KnownCrime = JSON.parse(readFileSync("public/data/criminalidad.json", "utf8"));

/** Published types, with other figures for Spain: more offences, but still more people. */
const counts = (before: number, now: number) => ({
  population: published.years.map((_, i) => (i === published.years.length - 1 ? 110_000 : 100_000)),
  total: published.years.map((_, i) => (i === published.years.length - 1 ? now : before)),
  before: published.types.map(() => before),
  now: published.types.map(() => now),
});

describe("the figures", () => {
  it("divides each year by its own population: the offences can go up and the rate down", () => {
    const place = counts(3_000, 3_150);
    expect(crimeFigures(published, place)).toMatchObject({ cases: 3_150, casesBefore: 3_000, rateBefore: 30 });
    expect(crimeFigures(published, place).rate).toBeCloseTo(28.64, 2);
    expect(crimeFigures(published, place).change).toBeCloseTo(-4.55, 2);
    expect(crimeAndPeople(place).cases).toBeCloseTo(5);
    expect(crimeAndPeople(place).people).toBeCloseTo(10);
  });

  it("gives no percentage with few cases in either year, but does give the cases", () => {
    expect(crimeFigures(published, counts(MIN_CASES - 1, 500)).change).toBeNull();
    expect(crimeFigures(published, counts(500, MIN_CASES - 1)).change).toBeNull();
    expect(crimeFigures(published, counts(0, 2))).toMatchObject({ cases: 2, casesBefore: 0, change: null });
    expect(crimeFigures(published, counts(MIN_CASES, MIN_CASES)).change).not.toBeNull();
  });

  it("writes them in Spanish, and never a small rate as zero", () => {
    expect([37.91, 0.528, 0.006, 0].map(formatRate)).toEqual(["37,9", "0,53", "<\u00a00,01", "0"]);
    expect([2.31, -0.37, 0.04, -0.04].map(formatChange)).toEqual(["+2,3 %", "−0,4 %", "0,0 %", "0,0 %"]);
    expect([1_880_909, 13_987, 2_758, 28].map(roundCases)).toEqual(["1.881.000", "14.000", "2760", "28"]);
  });
});

describe("the tables", () => {
  it("has the 52 provinces in alphabetical order, whatever their rates", () => {
    const names = crimeByProvince(published).map((p) => p.name);
    expect(names).toHaveLength(52);
    expect(names).toEqual([...names].sort(new Intl.Collator("es-ES").compare));
    expect(names[0]).toBe("A Coruña");
  });

  it("has every type in the order of the Ministry, with its level", () => {
    const rows = crimeByType(published, SPAIN_PLACE);
    expect(rows.map((r) => r.key)).toEqual(CRIME_TYPES.map((t) => t.key));
    expect(Object.fromEntries(rows.map((r) => [r.key, r.level]))).toMatchObject({ total: 0, conventional: 1, theft: 2, homeBurglary: 3, cyber: 1, cyberFraud: 2 });
    expect(published.types).toEqual(CRIME_TYPES.map((t) => t.key));
  });

  it("draws the same months of each year", () => {
    const series = crimeSeries(published, SPAIN_PLACE);
    expect(series[0].year).toBe(2016);
    expect(series.at(-1)).toMatchObject({ year: published.year, cases: published.spain.now[0] });
    expect(series.at(-1)!.rate).toBeCloseTo(crimeFigures(published, published.spain).rate);
  });
});

describe("the places and the words", () => {
  it("opens with Spain unless the address has a province", () => {
    expect(placeBySlug(null)).toBe(SPAIN_PLACE);
    expect(placeBySlug("marte")).toBe(SPAIN_PLACE);
    expect(placeBySlug("soria")).toBe(CRIME_PLACES.find((p) => p.code === "42"));
  });

  it("always says which months, and fits", () => {
    expect([1, 2, 3, 4].map((quarter) => monthsText({ ...published, quarter }))).toEqual(["de enero a marzo", "de enero a junio", "de enero a septiembre", "de enero a diciembre"]);
    for (const data of [undefined, published, { ...published, quarter: 4 }]) expect(crimeDescription(data).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(crimeDescription(published)).toContain(`${monthsText(published)} de ${published.year}`);
  });
});
