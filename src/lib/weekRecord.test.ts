import { describe, expect, it } from "vitest";
import { recordText, recordYear, timeOfYear, weekRecord } from "./weekRecord";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** A bulletin every 7 days from `start` to `end`, with the value `level` gives for each date. */
function series(start: string, end: string, level: (date: string) => number | null) {
  const dates: string[] = [];
  for (let t = Date.parse(`${start}T00:00:00Z`); t <= Date.parse(`${end}T00:00:00Z`); t += 7 * DAY) dates.push(iso(t));
  return { dates, values: dates.map(level) };
}

/** The same every week of a year, from a table by year; 50 for the rest. */
const byYear = (table: Record<number, number>) => (date: string) => table[Number(date.slice(0, 4))] ?? 50;

/** Ends exactly on `end`, so that the last week is the one being judged. */
function upTo(end: string, level: (date: string) => number | null, start = "1988-01-05") {
  const s = series(start, end, level);
  if (s.dates.at(-1) !== end) {
    s.dates.push(end);
    s.values.push(level(end));
  }
  return s;
}

const judge = ({ dates, values }: ReturnType<typeof upTo>) => weekRecord(dates, values);

describe("weekRecord", () => {
  it("finds a record low and the year that held it before", () => {
    const { dates, values } = upTo("2026-12-08", byYear({ 1995: 30, 2026: 25 }));
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ kind: "low", rank: 1, since: null, years: 39, firstYear: 1988 });
    expect(record.previous).toEqual({ year: 1995, percent: 30 });
    expect(recordText(record)).toBe(
      "Es la reserva más baja para principios de diciembre desde que hay datos, en 1988. " +
        "El mínimo anterior para esta época era de 1995, con el 30\u00a0%.",
    );
    expect(recordYear(record)).toBe(1995);
  });

  it("gives a decimal when the record it beats would round to the same", () => {
    const { dates, values } = upTo("2026-12-08", byYear({ 2022: 52.8, 2026: 53.4 }));
    expect(recordText(judge({ dates, values }))).toBe(
      "Es la reserva más alta para principios de diciembre desde que hay datos, en 1988. " +
        "El máximo anterior para esta época era de 2022, con el 52,8\u00a0%.",
    );
  });

  it("finds a record high", () => {
    const { dates, values } = upTo("2026-07-15", byYear({ 2014: 80, 2026: 81 }));
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ kind: "high", rank: 1, previous: { year: 2014, percent: 80 } });
    expect(recordText(record)).toMatch(/^Es la reserva más alta para mediados de julio desde que hay datos/);
  });

  it("says since when it is the lowest in many years", () => {
    const { dates, values } = upTo("2026-03-03", byYear({ 1992: 20, 1995: 28, 2026: 30 }));
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ kind: "low", rank: 3, since: { year: 1995, percent: 28 } });
    expect(recordText(record)).toBe("Es la reserva más baja para principios de marzo desde 1995, cuando estaba al 28\u00a0%.");
    expect(recordYear(record)).toBe(1995);
  });

  it("gives the place when it is near the top but was beaten not long ago", () => {
    const { dates, values } = upTo("2026-12-08", byYear({ 2022: 20, 2023: 25, 2026: 30 }));
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ kind: "low", rank: 3, since: { year: 2023 } });
    expect(recordText(record)).toBe("Es la 3.ª reserva más baja para principios de diciembre de los 39 años con datos.");
    expect(recordYear(record)).toBeNull();
  });

  it("says nothing for an ordinary week", () => {
    const level = (date: string) => 30 + (Number(date.slice(0, 4)) % 7) * 5;
    const { dates, values } = upTo("2026-12-08", (date) => (date === "2026-12-08" ? 45 : level(date)));
    const record = weekRecord(dates, values)!;
    expect(record.rank).toBeGreaterThan(5);
    expect(recordText(record)).toBeNull();
    expect(recordYear(record)).toBeNull();
  });

  it("does not call a tie a record", () => {
    const { dates, values } = upTo("2026-12-08", byYear({ 2001: 25, 2026: 25 }));
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ rank: 2, since: { year: 2001, percent: 25 } });
    expect(recordText(record)).toBe("Es la reserva más baja para principios de diciembre desde 2001, cuando estaba al 25\u00a0%.");
  });

  it("compares with the lowest value of each year within a week of the date", () => {
    const level = (date: string) => (date === "2010-12-14" ? 26 : date >= "2026-01-01" ? 27 : 50);
    const { dates, values } = upTo("2026-12-08", level);
    // 2010-12-14 is six days after the 8th: it counts, so this is not a record.
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ rank: 2, previous: { year: 2010, percent: 26 } });
  });

  it("leaves out what is more than a week away", () => {
    const level = (date: string) => (date === "2010-12-21" ? 26 : date >= "2026-01-01" ? 27 : 50);
    const record = judge(upTo("2026-12-08", level))!;
    expect(record).toMatchObject({ rank: 1, previous: { percent: 50 } });
  });

  it("compares the last days of December with the first of January", () => {
    // Week 52 of the year: the window of each earlier year reaches into January.
    const level = (date: string) => (date === "2005-01-03" ? 20 : date === "2026-12-31" ? 22 : 50);
    const { dates, values } = upTo("2026-12-31", level, "1988-01-04");
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ kind: "low", rank: 2, since: { year: 2004, percent: 20 } });
    expect(timeOfYear("2026-12-31")).toBe("finales de diciembre");
  });

  it("compares the first days of January with the end of the year before", () => {
    const level = (date: string) => (date === "2009-12-30" ? 20 : date >= "2026-01-01" ? 22 : 50);
    const { dates, values } = upTo("2026-01-02", level, "1988-01-06");
    const record = weekRecord(dates, values)!;
    expect(record).toMatchObject({ rank: 2, since: { year: 2010, percent: 20 } });
  });

  it("finds 29 February in other years around 1 March", () => {
    const { dates, values } = upTo("2024-02-29", byYear({ 2001: 10, 2024: 12 }));
    expect(weekRecord(dates, values)).toMatchObject({ rank: 2, since: { year: 2001 } });
  });

  it("skips years without data at that time and starts with the first one that has it", () => {
    // A basin that starts reporting in the summer of 1990 and misses 2000.
    const level = (date: string) => {
      if (date < "1990-06-01" || date.startsWith("2000")) return null;
      return date.startsWith("2026") ? 10 : 50;
    };
    const record = judge(upTo("2026-04-07", level))!;
    expect(record).toMatchObject({ firstYear: 1991, years: 35, rank: 1 });
    expect(recordText(record)).toContain("desde que hay datos, en 1991");
  });

  it("needs ten earlier years and data for the last week", () => {
    expect(judge(upTo("2026-12-08", () => 50, "2018-01-02"))).toBeNull();
    const { dates, values } = upTo("2026-12-08", () => 50);
    values[values.length - 1] = null;
    expect(weekRecord(dates, values)).toBeNull();
    expect(weekRecord([], [])).toBeNull();
    expect(recordText(null)).toBeNull();
  });
});

describe("timeOfYear", () => {
  it("splits each month in three", () => {
    expect(timeOfYear("2026-12-08")).toBe("principios de diciembre");
    expect(timeOfYear("2026-03-15")).toBe("mediados de marzo");
    expect(timeOfYear("2026-07-21")).toBe("finales de julio");
  });
});
