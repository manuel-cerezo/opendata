import { describe, expect, it } from "vitest";
import { KEEP_MONTHS, PROVINCE_CODES, buildSeries, cell, findProblem, parsePx, placeOf, readAffiliates, serialize } from "./afiliados.mjs";

const PLACES = ["Total Nacional", "1. Araba/Álava", "11. Cádiz", "51. Ceuta"];

/**
 * Una tabla PC-Axis como la de la Seguridad Social, con las mismas variables pero menos valores:
 * cada fila es un mes y un lugar; cada columna, un régimen y un sexo. El valor de «todos los
 * regímenes, total» es `value(mes, lugar)`; los demás, basura que no debe leerse.
 */
function pxText(periods, value, places = PLACES) {
  const rows = [];
  periods.forEach((period, p) =>
    places.forEach((_, i) => {
      const total = value(p, i);
      rows.push([total, 1, 2, 3, 4, 5].join(" "));
    }),
  );
  const list = (values) => values.map((v) => `"${v}"`).join(",");
  return [
    'CHARSET="ANSI";',
    'TITLE="03m. Por sexo, provincia y regimen";',
    'STUB="Periodo","Provincia";',
    'HEADING="Regímenes","Sexo";',
    `VALUES("Periodo")=${list(periods)};`,
    // Los valores largos se parten en varias líneas, como en la tabla de verdad.
    `VALUES("Provincia")=${list(places.slice(0, 2))},\r\n${list(places.slice(2))};`,
    'VALUES("Regímenes")="TODOS LOS REGÍMENES","REGIMEN GENERAL";',
    'VALUES("Sexo")="Total Sexo","Mujer","Varón";',
    "DECIMALS=6;",
    'NOTE=" ";',
    "DATA=",
    `${rows.join("\r\n")};`,
    "",
  ].join("\r\n");
}

const periodsFrom = (year, month, n) =>
  Array.from({ length: n }, (_, i) => new Date(Date.UTC(year, month - 1 + i, 1)).toISOString().slice(0, 7).replace("-", ""));

describe("parsePx", () => {
  it("reads the variables, their values and the data, across lines", () => {
    const px = parsePx(pxText(["202610", "202611"], (p, i) => 100 * p + i + 0.4));
    expect(px.stub).toEqual(["Periodo", "Provincia"]);
    expect(px.heading).toEqual(["Regímenes", "Sexo"]);
    expect(px.values.Provincia).toEqual(PLACES);
    expect(px.data).toHaveLength(2 * 4 * 2 * 3);
    expect(cell(px, { Periodo: 1, Provincia: 2, Regímenes: 0, Sexo: 0 })).toBe(102.4);
    expect(cell(px, { Periodo: 1, Provincia: 2, Regímenes: 1, Sexo: 2 })).toBe(5);
  });

  it("reads the missing values of PC-Axis as null", () => {
    const text = pxText(["202611"], () => 7).replace("DATA=\r\n7 ", 'DATA=\r\n".." ');
    expect(parsePx(text).data[0]).toBeNull();
  });

  it("fails when the data don't fill the table", () => {
    expect(() => parsePx(pxText(["202611"], () => 7).replace(/ 5;/, ";"))).toThrow(/debería traer/);
    expect(() => parsePx("TITLE=\"x\";")).toThrow(/DATA/);
  });
});

describe("placeOf", () => {
  it("reads the INE code of the province, and the total of Spain", () => {
    expect(placeOf("1. Araba/Álava")).toBe("01");
    expect(placeOf("11. Cádiz")).toBe("11");
    expect(placeOf("52. Melilla")).toBe("52");
    expect(placeOf("Total Nacional")).toBe("total");
    expect(placeOf("99. Extranjero")).toBeNull();
    expect(placeOf("No consta")).toBeNull();
  });
});

describe("readAffiliates", () => {
  it("keeps every regime and both sexes, rounded, by month and place", () => {
    const px = parsePx(pxText(["202610", "202611"], (p, i) => [22_000_000.4, 200_000.6, 400_000.2, 27_000][i] + p));
    expect(readAffiliates(px)).toEqual({
      "2026-10": { total: 22_000_000, "01": 200_001, "11": 400_000, "51": 27_000 },
      "2026-11": { total: 22_000_001, "01": 200_002, "11": 400_001, "51": 27_001 },
    });
  });
});

/** Todas las provincias con los mismos afiliados cada mes, y España, su suma. */
function everyProvince(months, count) {
  return Object.fromEntries(
    months.map((month) => {
      const provinces = Object.fromEntries(PROVINCE_CODES.map((code) => [code, count(month, code)]));
      return [month, { ...provinces, total: Object.values(provinces).reduce((a, b) => a + b, 0) }];
    }),
  );
}

const monthsFrom = (year, month, n) => periodsFrom(year, month, n).map((code) => `${code.slice(0, 4)}-${code.slice(4)}`);

describe("buildSeries", () => {
  it("keeps the last KEEP_MONTHS complete months, with the total of the table for Spain", () => {
    const months = everyProvince(monthsFrom(2023, 1, 47), () => 400_000);
    months["2026-12"] = { total: 21_000_000 }; // Incompleto: sin provincias.
    const series = buildSeries(months, "2026-12-16");
    expect(series.months).toHaveLength(KEEP_MONTHS);
    expect(series.months.at(-1)).toBe("2026-11");
    expect(series.spain.at(-1)).toBe(52 * 400_000);
    expect(series.provinces["11"]).toHaveLength(KEEP_MONTHS);
    expect(series.updated).toBe("2026-12-16");
    expect(series.source.author).toMatch(/Seguridad Social/);
  });
});

describe("findProblem", () => {
  const good = buildSeries(everyProvince(monthsFrom(2024, 11, 25), (month) => 420_000 + Number(month.slice(5))), "2026-12-16");

  it("lets a plausible table through", () => {
    expect(findProblem(good, null)).toBeNull();
    expect(findProblem(good, { months: ["2026-10"] })).toBeNull();
  });

  it("stops a table without a year of months", () => {
    expect(findProblem({ ...good, months: good.months.slice(-12), spain: good.spain.slice(-12) }, null)).toMatch(/13/);
  });

  it("stops an implausible total, or one that jumps", () => {
    expect(findProblem({ ...good, spain: [...good.spain.slice(0, -1), 1_000] }, null)).toMatch(/verosímil/);
    expect(findProblem({ ...good, spain: [...good.spain.slice(0, -1), good.spain.at(-1) * 1.2] }, null)).toMatch(/demasiado/);
  });

  it("stops provinces that don't add up to Spain", () => {
    const provinces = { ...good.provinces, "28": [...good.provinces["28"].slice(0, -1), 4_000_000] };
    expect(findProblem({ ...good, provinces }, null)).toMatch(/suman/);
  });

  it("stops a table older than the one already published", () => {
    expect(findProblem(good, { months: ["2026-12"] })).toMatch(/ya se había publicado/);
  });
});

describe("serialize", () => {
  it("writes valid JSON, a province per line", () => {
    const series = buildSeries(everyProvince(monthsFrom(2025, 11, 13), () => 400_000), "2026-12-16");
    const text = serialize(series);
    expect(JSON.parse(text)).toEqual(series);
    expect(text.split("\n").filter((line) => /^ {2}"\d\d": \[/.test(line))).toHaveLength(52);
  });
});
