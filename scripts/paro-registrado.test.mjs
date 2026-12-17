import { describe, expect, it } from "vitest";
import {
  HIDDEN_AS,
  KEEP_MONTHS,
  PROVINCE_CODES,
  buildSeries,
  findProblem,
  latestYear,
  monthsOf,
  parseCount,
  parseYear,
  serialize,
  yearUrl,
} from "./paro-registrado.mjs";

const HEADER =
  "Código mes ;mes;Código de CA;Comunidad Autónoma;Codigo Provincia;Provincia;Codigo Municipio; Municipio;total Paro Registrado;Paro hombre edad < 25";

/** Un CSV como el del SEPE, con su línea de título. */
const csv = (rows) => [";;;;PARO REGISTRADO POR MUNICIPIOS;;;;", HEADER, ...rows, ""].join("\r\n");

const row = (month, province, town, total) =>
  `${month};Mes;1;Andalucía;${province};Provincia;${String(province).padStart(2, "0")}001;${town};${total};0`;

/** Todas las provincias con el mismo paro cada mes, para probar las series. */
function everyProvince(months, count) {
  return Object.fromEntries(months.map((month) => [month, Object.fromEntries(PROVINCE_CODES.map((code) => [code, count(month, code)]))]));
}

const monthsFrom = (year, month, n) =>
  Array.from({ length: n }, (_, i) => {
    const date = new Date(Date.UTC(year, month - 1 + i, 1));
    return date.toISOString().slice(0, 7);
  });

describe("parseCount", () => {
  it("reads the figures and counts the hidden ones as HIDDEN_AS", () => {
    expect(parseCount("1387")).toBe(1387);
    expect(parseCount(" 0 ")).toBe(0);
    expect(parseCount("<5")).toBe(HIDDEN_AS);
    expect(parseCount("")).toBeNull();
    expect(parseCount("n.d.")).toBeNull();
  });
});

describe("parseYear", () => {
  it("adds up the towns of each province, month by month", () => {
    const months = parseYear(
      csv([row("202611", 4, "Abla", "65"), row("202611", 4, "Abrucena", "<5"), row("202611", 42, "Soria", "2000"), row("202610", 4, "Abla", "70")]),
    );
    expect(months).toEqual({ "2026-11": { "04": 65 + HIDDEN_AS, "42": 2000 }, "2026-10": { "04": 70 } });
  });

  it("finds the columns by their names, whatever the accents and spaces", () => {
    const text = [";;título", "codigo MES;Codigo Provincia;total paro registrado ", "202601;7;12"].join("\n");
    expect(parseYear(text)).toEqual({ "2026-01": { "07": 12 } });
  });

  it("fails without the header", () => {
    expect(() => parseYear("a;b;c\n1;2;3")).toThrow(/Código mes/);
  });

  it("leaves out unknown provinces and broken rows", () => {
    expect(parseYear(csv([row("202611", 99, "Nada", "5"), row("2026", 4, "Abla", "5"), row("202611", 4, "Abla", "x")]))).toEqual({});
  });
});

describe("buildSeries", () => {
  const months = monthsFrom(2024, 1, 30);
  const all = everyProvince(months, (month, code) => (code === "28" ? 1000 : 100) + Number(month.slice(5)));

  it("keeps the last KEEP_MONTHS whole months, with Spain as the sum of the 52 provinces", () => {
    const series = buildSeries([all], "2026-12-09");
    expect(series.months).toHaveLength(KEEP_MONTHS);
    expect(series.months.at(-1)).toBe(months.at(-1));
    expect(series.provinces["28"].at(-1)).toBe(1000 + 6);
    expect(series.spain.at(-1)).toBe(51 * (100 + 6) + 1000 + 6);
    expect(series.updated).toBe("2026-12-09");
  });

  it("leaves out a month without every province, and lets the newer parts win", () => {
    const partial = { "2026-07": { "01": 5 } };
    const newer = everyProvince(["2026-06"], () => 7);
    const series = buildSeries([all, partial, newer], null);
    expect(series.months.at(-1)).toBe("2026-06");
    expect(series.provinces["01"].at(-1)).toBe(7);
  });

  it("goes back and forth with monthsOf, to keep the months of the file", () => {
    const series = buildSeries([all], null);
    expect(buildSeries([monthsOf(series)], null)).toEqual(series);
    expect(monthsOf(null)).toEqual({});
  });
});

describe("findProblem", () => {
  const good = buildSeries([everyProvince(monthsFrom(2025, 11, 13), () => 46_000)], null);

  it("accepts a year of plausible figures", () => {
    expect(findProblem(good, null)).toBeNull();
  });

  it("needs thirteen months for the change in a year", () => {
    const short = buildSeries([everyProvince(monthsFrom(2026, 1, 12), () => 46_000)], null);
    expect(findProblem(short, null)).toMatch(/13/);
  });

  it("rejects a total of Spain out of range or a jump from one month to the next", () => {
    expect(findProblem({ ...good, spain: [...good.spain.slice(0, -1), 500] }, null)).toMatch(/verosímil/);
    expect(findProblem({ ...good, spain: [...good.spain.slice(0, -1), good.spain.at(-1) * 1.3] }, null)).toMatch(/demasiado/);
  });

  it("doesn't go back to an older month than the one already published", () => {
    expect(findProblem(good, { months: ["2027-01"] })).toMatch(/2027-01/);
  });
});

describe("latestYear", () => {
  it("is last year in January, when the CSV of the year doesn't exist yet", () => {
    expect(latestYear("2027-01-20")).toBe(2026);
    expect(latestYear("2026-12-17")).toBe(2026);
  });
});

describe("serialize", () => {
  it("writes valid JSON with a province on each line", () => {
    const series = buildSeries([everyProvince(monthsFrom(2025, 11, 13), () => 46_000)], "2026-12-09");
    const text = serialize(series);
    expect(JSON.parse(text)).toEqual(series);
    expect(text.split("\n").filter((line) => line.startsWith('  "'))).toHaveLength(52);
  });
});

describe("yearUrl", () => {
  it("is the CSV of the year in the open data of the SEPE", () => {
    expect(yearUrl(2026)).toBe(
      "https://sede.sepe.gob.es/es/portaltrabaja/resources/sede/datos_abiertos/datos/Paro_por_municipios_2026_csv.csv",
    );
  });
});
