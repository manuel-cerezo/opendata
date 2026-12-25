import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIRST_YEAR, YEAR_WEEKS, weekDates } from "../src/constants/wildfires.ts";
import { MAX_BYTES, buildWildfires, closedWeeks, findProblem, meanUntil, readTotals, readWeeks, serialize, staleYears } from "./incendios.mjs";

/** La respuesta de `weekly`, con las fechas del año en que se pide, como la da la API. */
function response(areas, { askedIn = 2026 } = {}) {
  let total = 0;
  const row = (i, area) => ({ iso3: "ESP", week: i + 1, min_year: FIRST_YEAR, mddate: weekDates(askedIn, i + 1).end.replaceAll("-", ""), area_ha: area });
  const all = Array.from({ length: YEAR_WEEKS }, (_, i) => areas[i] ?? null);
  return {
    banfweekly: all.map((area, i) => row(i, area)),
    banfcumulative: all.map((area, i) => row(i, area === null ? null : (total += area))),
  };
}

const full = (area) => Array(YEAR_WEEKS).fill(area);
const history = (until, area = 1_000) =>
  Object.fromEntries(Array.from({ length: until - FIRST_YEAR + 1 }, (_, i) => [FIRST_YEAR + i, { total: area * YEAR_WEEKS, weeks: full(area) }]));
const build = (weeks, over = {}) => buildWildfires({ year: 2026, weeks, history: history(2025), ...over });
const usual = build([0, 0, 500, 9_000]);

describe("weekDates", () => {
  it("starts on the 1st of January and leaves the 31st of December out", () => {
    expect(weekDates(2026, 1)).toEqual({ start: "2026-01-01", end: "2026-01-07" });
    expect(weekDates(2026, 29)).toEqual({ start: "2026-07-16", end: "2026-07-22" });
    expect(weekDates(2026, 52).end).toBe("2026-12-30");
    expect(weekDates(2028, 52).end).toBe("2028-12-29");
  });
});

describe("readWeeks", () => {
  it("keeps the zeros and the weeks that aren't published apart", () => {
    const weeks = readWeeks(response([0, 36, 31]), 2026);
    expect(weeks).toHaveLength(52);
    expect(weeks.slice(0, 5)).toEqual([0, 36, 31, null, null]);
  });

  it("reads a year that is over, whose dates come with the current year", () => {
    expect(readWeeks(response(full(10)), 2024)).toEqual(full(10));
    expect(readWeeks(response(full(10), { askedIn: 2028 }), 2027)).toEqual(full(10));
  });

  it("stops at anything that isn't what it expects", () => {
    const change = (edit) => {
      const raw = response([0, 36, 31]);
      edit(raw);
      return () => readWeeks(raw, 2026);
    };
    expect(change((r) => r.banfweekly.pop())).toThrow("no trae 52 semanas");
    expect(change((r) => (r.banfweekly[1].iso3 = "PRT"))).toThrow("PRT");
    expect(change((r) => (r.banfweekly[1].mddate = "20260118"))).toThrow("acaba en 20260118");
    expect(change((r) => (r.banfweekly[1].min_year = 2010))).toThrow("ya no empieza en 2006");
    expect(change((r) => (r.banfweekly[1].area_ha = -4))).toThrow("superficie rara");
    expect(change((r) => (r.banfweekly[1].area_ha = "36"))).toThrow("superficie rara");
    expect(change((r) => (r.banfcumulative[2].area_ha = 90))).toThrow("el acumulado es 90");
    expect(() => readWeeks({ detail: "Not Found" }, 2026)).toThrow();
  });
});

describe("closedWeeks", () => {
  it("drops the week in progress, even if it already has something", () => {
    const values = readWeeks(response([0, 36, 31, 5]), 2026);
    expect(closedWeeks(values, 2026, "2026-01-28")).toEqual([0, 36, 31]);
    expect(closedWeeks(values, 2026, "2026-01-29")).toEqual([0, 36, 31, 5]);
  });

  it("doesn't turn a week that isn't published into a zero", () => {
    expect(closedWeeks(readWeeks(response([0, 36]), 2026), 2026, "2026-02-20")).toEqual([0, 36]);
  });

  it("has nothing in the first days of January", () => {
    expect(closedWeeks(readWeeks(response([]), 2027), 2027, "2027-01-02")).toEqual([]);
  });

  it("rejects a gap between two weeks", () => {
    expect(() => closedWeeks([1, null, 3], 2026, "2026-03-01")).toThrow("falta la semana 2 de 2026");
  });
});

describe("the years that are over", () => {
  it("reads their totals", () => {
    expect(readTotals([{ year: 2006, ba: 118368, nf: 219 }])).toEqual({ 2006: 118368 });
    expect(() => readTotals([])).toThrow("vacíos");
    expect(() => readTotals([{ year: 2006, ba: null }])).toThrow("raro");
  });

  it("only asks again for the ones it lacks or that have changed", () => {
    const totals = Object.fromEntries(Object.entries(history(2025)).map(([y, { total }]) => [y, total]));
    expect(staleYears(null, totals, 2026)).toHaveLength(20);
    expect(staleYears(history(2025), totals, 2026)).toEqual([]);
    expect(staleYears(history(2025), { ...totals, 2021: 60_000 }, 2026)).toEqual([2021]);
    // In January, the year that has just finished.
    expect(staleYears(history(2025), { ...totals, 2026: 302_131 }, 2027)).toEqual([2026]);
  });

  it("averages them until a week", () => {
    expect(meanUntil({ 2006: { weeks: [1, 2, 3] }, 2007: { weeks: [3, 4, 50] } }, 2)).toBe(5);
  });
});

describe("findProblem", () => {
  it("accepts complete data, new or revised", () => {
    expect(findProblem(usual)).toBeNull();
    expect(findProblem(usual, usual)).toBeNull();
    expect(findProblem(build([0, 0, 400, 8_700, 100]), usual)).toBeNull();
  });

  it("doesn't stop a terrible year", () => {
    expect(findProblem(build([0, 0, 500, 9_000, 600_000, 400_000]), usual)).toBeNull();
  });

  it("accepts the change of year", () => {
    const next = buildWildfires({ year: 2027, weeks: [0], history: history(2026) });
    expect(findProblem(next, usual)).toBeNull();
    expect(findProblem(usual, next)).toMatch("lo publicado, hasta el 2027-01-07");
  });

  it("rejects fewer weeks than published, or much less burned", () => {
    expect(findProblem(build([0, 0, 500]), usual)).toMatch("lo publicado, hasta el 2026-01-28");
    expect(findProblem(build([0, 0, 0, 0, 0]), usual)).toMatch("baja de 9500 a 0 ha");
  });

  it("rejects years that are missing, don't add up or change a lot", () => {
    const year2010 = (value) => build(usual.weeks, { history: { ...history(2025), 2010: value } });
    expect(findProblem(build(usual.weeks, { history: history(2024) }))).toMatch("no están todos los años");
    expect(findProblem(year2010({ total: 51_000, weeks: full(1_000).slice(1) }))).toMatch("a 2010 le faltan semanas");
    expect(findProblem(year2010({ total: 50_000, weeks: full(1_000) }))).toMatch("las semanas suman 52000 ha");
    expect(findProblem(year2010({ total: undefined, weeks: full(1_000) }))).toMatch("las semanas suman");
    expect(findProblem(year2010({ total: 520, weeks: full(10) }))).toMatch("solo habrían ardido 520 ha");
    expect(findProblem(year2010({ total: 104_000, weeks: full(2_000) }), usual)).toMatch("el total de 2010 cambia de 52000 a 104000 ha");
    // El 31 de diciembre no está en ninguna semana.
    expect(findProblem(year2010({ total: 54_735, weeks: full(1_000) }), usual)).toBeNull();
  });

  it("rejects another unit", () => {
    expect(findProblem(build([0, 0, 500, 9_000_000]))).toMatch("un año llega a 9000500 ha");
  });
});

describe("the published file", () => {
  const text = readFileSync("public/data/incendios.json", "utf8");
  const data = JSON.parse(text);

  it("passes its own rule, has a year per line and stays small", () => {
    expect(findProblem(data)).toBeNull();
    expect(serialize(data)).toBe(text);
    expect(text.split("\n").filter((line) => /^"20\d\d":/.test(line))).toHaveLength(data.year - FIRST_YEAR);
    expect(Buffer.byteLength(text)).toBeLessThan(MAX_BYTES);
    expect(data.until).toBe(weekDates(data.year, data.weeks.length).end);
  });
});
