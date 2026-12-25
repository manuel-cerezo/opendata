import { describe, expect, it } from "vitest";
import { CRIME_START, CRIME_TYPES } from "../src/constants/crime.ts";
import { PROVINCES } from "../src/constants/provinces.ts";
import { CODES, PLACE_KEYS, buildCrime, findBalances, findProblem, findTable, parseCount, parsePeriod, readPopulation, readTable, serialize } from "./criminalidad.mjs";

const YEAR = 2018;
const NAMES = {
  "01": "Araba/Álava", "03": "Alicante/Alacant", "07": "Balears (Illes)", 12: "Castellón/Castelló", 15: "Coruña (A)",
  26: "Rioja (La)", 35: "Palmas (Las)", 46: "Valencia/València", spain: "Total Nacional", abroad: "En el extranjero",
};
const nameOf = (key) => NAMES[key] ?? PROVINCES.find((p) => p.code === key).name;

/** Los delitos de una provincia de 100.000 habitantes en nueve meses: 3.000, sumando cada parte. */
const COUNTS = {
  homicide: 1, attemptedHomicide: 2, injuries: 50, kidnapping: 0, sexualPenetration: 7, sexualOther: 20, robbery: 60, burglary: 150, homeBurglary: 100,
  theft: 800, vehicles: 40, drugs: 30, otherConventional: 1240, cyberFraud: 500, cyberOther: 100,
};
const complete = (c) => {
  const sexual = c.sexualPenetration + c.sexualOther;
  const conventional = c.homicide + c.attemptedHomicide + c.injuries + c.kidnapping + sexual + c.robbery + c.burglary + c.theft + c.vehicles + c.drugs + c.otherConventional;
  const cyber = c.cyberFraud + c.cyberOther;
  return { ...c, sexual, conventional, cyber, total: conventional + cyber };
};
const times = (c, n) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v * n]));
const dots = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");

/** Un CSV como los del portal. `change` cambia o quita líneas (null). */
function csv(year, change = (line) => line) {
  const own = complete(COUNTS);
  const lines = PLACE_KEYS.flatMap((key) => {
    // 52 provincias y el extranjero, todos iguales.
    const counts = key === "spain" ? times(own, 53) : own;
    return CRIME_TYPES.flatMap(({ key: type, source }) => [
      `${nameOf(key)};${source.toUpperCase()};enero-septiembre ${year - 1};${dots(counts[type])}`,
      `${nameOf(key)};${source.toUpperCase()};enero-septiembre ${year};${dots(counts[type])}`,
      `${nameOf(key)};${source.toUpperCase()};Variación % ${year}/${year - 1};0,0`,
    ]);
  });
  return `\uFEFFProvincias;Tipología penal;Periodos:;Total\r\n${lines.map(change).filter(Boolean).join("\r\n")}\r\n`;
}
const population = Object.fromEntries(["spain", ...CODES].map((key) => [key, { 2016: 1, 2017: 1, 2018: 1 }]).map(([key, years]) => [key, Object.fromEntries(Object.keys(years).map((y) => [y, key === "spain" ? 5_200_000 : 100_000]))]));
const build = (change, over = {}) =>
  buildCrime({
    year: YEAR, quarter: 3, updated: "2018-12-10", population,
    tables: { 2017: readTable(csv(2017), 3), 2018: readTable(csv(2018, change), 3) },
    ...over,
  });

describe("findBalances", () => {
  it("finds the last one, whatever the order of the links", () => {
    const html = '<a href="/x?path=/DatosBalanceAnt/20254/">Cuarto</a><a href="/x?path=/DatosBalanceAnt/20262/">Segundo</a><a href="/x?path=/DatosBalanceAnt/20261/">Primero</a>';
    expect(findBalances(html)[0]).toEqual({ year: 2026, quarter: 2 });
    expect(() => findBalances("<p>En mantenimiento</p>")).toThrow(/ningún balance/);
  });
});

describe("findTable", () => {
  const item = (date, file, title) =>
    `<span>${date}</span><a href="/sec/jaxiPx/dlgExport.htm?path=/DatosBalanceAct//&file=${file}.px">x</a>
     <a href="/sec/jaxiPx/Tabla.htm?path=/DatosBalanceAct/l0/&amp;file=${file}.px&amp;L=0" class="titulo t2">${title}</a>`;
  const html =
    item("01/12/2026", "09007", "Balance trimestral de Criminalidad 2026, 3er Trimestre. Comunidades y Ciudades Autónomas") +
    item("10/12/2026", "09008", "Balance trimestral de Criminalidad 2026, 3er Trimestre. Provincias") +
    item("11/12/2026", "09009", "Balance trimestral de Criminalidad 2016. Capitales de provincia,municipios mayores de 50.000 habitantes e islas");

  it("takes the one of the provinces, with its own date", () => {
    expect(findTable(html, 2026)).toEqual({ path: "jaxiPx/files/_px/es/csv_bdsc/DatosBalanceAct/l0/09008.csv_bdsc?nocab=1", updated: "2026-12-10" });
  });

  it("fails without it, or if it's of another year", () => {
    expect(() => findTable(html.replace("Trimestre. Provincias", "Trimestre. Municipios"), 2026)).toThrow(/0 tablas/);
    expect(() => findTable(html, 2025)).toThrow(/se titula/);
  });
});

describe("the cells", () => {
  it("reads the periods as the source has written them", () => {
    for (const text of ["enero-septiembre 2016", "Enero-Septiembre2016"]) expect(parsePeriod(text)).toEqual({ year: 2016, quarter: 3 });
    expect(parsePeriod("Enero-diiciembre 2020")).toEqual({ year: 2020, quarter: 4 });
    expect(parsePeriod("Enero-marzo 2020")).toEqual({ year: 2020, quarter: 1 });
    expect(parsePeriod("Variación % 2026/2025")).toBeNull();
    expect(() => parsePeriod("julio-septiembre 2026")).toThrow(/desconocido/);
  });

  it("never takes a gap for a zero", () => {
    expect(parseCount("1.880.909")).toBe(1_880_909);
    expect(parseCount("0")).toBe(0);
    for (const text of ["", "..", "-", "1,5", "n.d."]) expect(() => parseCount(text)).toThrow(/número raro/);
  });
});

describe("readTable", () => {
  it("reads both years, without the percentages", () => {
    const table = readTable(csv(2018), 3);
    expect(Object.keys(table)).toEqual(["2017", "2018"]);
    expect(Object.keys(table[2018])).toHaveLength(54);
    expect(table[2018].spain["iii. total infracciones penales"]).toBe(53 * 3000);
  });

  it("stops at an unknown place, another period, a repeated row or other columns", () => {
    expect(() => readTable(csv(2018, (l) => l.replace("Soria;", "Sorja;")), 3)).toThrow(/provincia desconocida/);
    expect(() => readTable(csv(2018), 2)).toThrow(/trimestre 2/);
    expect(() => readTable(`${csv(2018)}Soria;8. hurtos;enero-septiembre 2018;800`, 3)).toThrow(/repetida/);
    expect(() => readTable("<!DOCTYPE html>", 3)).toThrow(/otras columnas/);
  });
});

describe("readPopulation", () => {
  const serie = (code, name, data) => ({ Nombre: name, MetaData: [{ T3_Variable: code === "00" ? "Total Nacional" : "Provincias", Codigo: code }, { T3_Variable: "Sexo", Codigo: "" }], Data: data });
  it("keeps only the 1st of January", () => {
    const data = [{ Fecha: "2026-01-01T00:00:00.000+01:00", Anyo: 2026, Valor: 90_000 }, { Fecha: "2025-10-01T00:00:00.000+02:00", Anyo: 2025, Valor: 89_000 }];
    expect(readPopulation([serie("00", "España", data), serie("42", "Soria", data)])).toEqual({ spain: { 2026: 90_000 }, 42: { 2026: 90_000 } });
  });
  it("fails when the INE answers with an error or an unknown place", () => {
    expect(() => readPopulation({ status: "No puede mostrarse" })).toThrow(/población/);
    expect(() => readPopulation([serie("99", "?", [])])).toThrow(/desconocido/);
  });
});

describe("buildCrime", () => {
  it("has every year since the first, the types of two and what happened abroad", () => {
    const data = build();
    expect(data).toMatchObject({ until: "2018-09-30", years: [CRIME_START, 2017, 2018] });
    expect(data.spain.total).toEqual([159_000, 159_000, 159_000]);
    expect(data.provinces["42"].now[data.types.indexOf("theft")]).toBe(800);
    expect(data.abroad.population).toBeUndefined();
    expect(findProblem(data, null)).toBeNull();
  });

  it("takes each year from the table of the next one, already revised", () => {
    const revised = (line) => (/^(Soria|Total Nacional);(III|I|8)\..*2017;/.test(line) ? line.replace(/[\d.]+$/, (n) => dots(parseCount(n) + 5)) : line);
    expect(build(revised).provinces["42"].total).toEqual([3000, 3005, 3000]);
  });

  it("fails if the Ministry changes the types or the INE hasn't the year", () => {
    expect(() => build((l) => l.replace("8. HURTOS", "8. HURTOS Y ROBOS"))).toThrow(/categorías/);
    expect(() => build((l) => (l.startsWith("Soria;8. HURTOS") ? null : l))).toThrow(/categorías/);
    expect(() => build(undefined, { population: { ...population, 42: { 2016: 100_000, 2017: 100_000 } } })).toThrow(/población de 42 a 1 de enero de 2018/);
  });
});

describe("findProblem", () => {
  const broken = (change) => {
    const data = structuredClone(build());
    change(data);
    return findProblem(data, null);
  };

  it("stops what doesn't add up", () => {
    expect(broken((d) => delete d.provinces["42"])).toMatch(/51 provincias/);
    expect(broken((d) => (d.provinces["42"].total[0] -= 1))).toMatch(/en 2016 las provincias suman/);
    expect(broken((d) => (d.provinces["42"].now[d.types.indexOf("theft")] += 1))).toMatch(/partes de «conventional»/);
    expect(broken((d) => (d.provinces["42"].before[0] = null))).toMatch(/no es un número/);
    expect(broken((d) => (d.provinces["42"].now[d.types.indexOf("homeBurglary")] = 151))).toMatch(/robos en casas/);
    expect(broken((d) => (d.spain.population[1] += 5_000))).toMatch(/habitantes/);
  });

  it("stops unlikely rates and jumps", () => {
    expect(findProblem(build(undefined, { population: Object.fromEntries(Object.entries(population).map(([k, v]) => [k, times(v, 10)])) }), null)).toMatch(/delitos al año/);
    // Los de España, a la mitad en un año.
    expect(broken((d) => {
      for (const p of [d.spain, d.abroad, ...Object.values(d.provinces)]) {
        p.before = p.before.map((v) => v * 2);
        p.total[1] *= 2;
      }
    })).toMatch(/cambia de 318000 a 159000/);
  });

  it("never goes back, and accepts small revisions only", () => {
    const now = build();
    expect(findProblem(now, now)).toBeNull();
    expect(findProblem(now, { ...now, quarter: 4 })).toMatch(/anterior al publicado/);
    expect(findProblem(now, { ...now, updated: "2018-12-11" })).toMatch(/anterior a la publicada/);
    const other = (factor) => ({ ...now, spain: { ...now.spain, total: now.spain.total.map((v) => Math.round(v * factor)) } });
    expect(findProblem(now, other(1.01))).toBeNull();
    expect(findProblem(now, other(1.2))).toMatch(/el total de 2016 pasa/);
  });
});

describe("serialize", () => {
  it("writes a province per line, in the order of their codes", () => {
    const text = serialize(build());
    expect(JSON.parse(text)).toEqual(build());
    expect([...text.matchAll(/^"(\d\d)":/gm)].map(([, code]) => code)).toEqual(PROVINCES.map((p) => p.code));
  });
});
