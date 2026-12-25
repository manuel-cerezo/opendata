import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BROADBAND_START, addMonths } from "../src/constants/broadband.ts";
import { PROVINCES } from "../src/constants/provinces.ts";
import { MAX_BYTES, SOURCE, buildBroadband, findCsv, findProblem, impliedPopulation, parseLines, parseRate, parseRows, revisedMonths, serialize } from "./banda-ancha.mjs";

const LAST = "2008-02";
const TODAY = "2008-04-28";
const PEOPLE = 52_000_000;
const UPDATED = { months: "2008-04-20", provinces: "2008-03-10" };
const CNMC = { Álava: "Araba/Álava", Alicante: "Alicante/Alacant", "Islas Baleares": "Balears, Illes", Castellón: "Castellón/Castelló", "A Coruña": "Coruña, A", "La Rioja": "Rioja, La", "Las Palmas": "Palmas, Las", Valencia: "Valencia/València" };

const rate = (lines, people) => ((lines / people) * 100).toFixed(1).replace(".", ",").replace(",0", "");

const month = (period, operator, technology, lines) => ({
  Mes: period,
  País: "España",
  Servicio: "Banda ancha fija minorista",
  Concepto: "Líneas",
  Operador: operator,
  "Tecnología de Acceso": technology,
  Unidades: "Unidades",
  "Líneas (Núm)": String(lines),
  "Tasa de Penetración (%)": rate(lines, PEOPLE),
});

const province = (name, operator, technology, lines, year = "2007") => ({
  Año: year,
  Provincia: name,
  Servicio: "Banda ancha fija",
  Concepto: "Líneas",
  Operador: operator,
  "Tecnología de Acceso BAF": `Líneas banda ancha ${technology}`,
  Unidades: "Unidades",
  "Lineas o Accesos (Núm)": String(lines),
  "Tasa de Penetración (%)": rate(lines, PEOPLE / 52),
});

/** Los dos ficheros: dos operadores de fibra, uno de cable y uno de radio. `change` cambia o quita filas (null). */
function files(change = (row) => row) {
  const monthly = [];
  for (let m = BROADBAND_START; m <= LAST; m = addMonths(m, 1)) {
    monthly.push(month(m, "Movistar", "FTTH", 12_000_000), month(m, "DIGI", "FTTH", 6_000_000));
    monthly.push(month(m, "Vodafone", "HFC", 1_560_000), month(m, "Resto", "WIFI-WIMAX-LMDS", 40_000), month(m, "Movistar", "Otros accesos banda ancha fija", 400_000));
    if (m < "2007-06") monthly.push(month(m, "Resto", "xDSL", 4_000));
  }
  const yearly = PROVINCES.flatMap(({ name }) => {
    const own = CNMC[name] ?? name;
    return [province(own, "Movistar", "FTTH", 240_000), province(own, "DIGI", "FTTH", 110_000), province(own, "Vodafone", "HFC", 30_000), province(own, "Resto", "otras tecnologías", 10_000)];
  });
  const keep = (rows) => rows.map((row) => change({ ...row })).filter(Boolean);
  return [keep(monthly), keep(yearly)];
}
const build = (change) => buildBroadband(...files(change), UPDATED);
const problem = (change, published = null) => findProblem(build(change), published, TODAY);

describe("findCsv", () => {
  const response = (over = {}) => ({
    success: true,
    result: {
      title: "Telecomunicaciones Mensual",
      license_id: "CC-BY-SA-4.0",
      extras: [{ key: "modified", value: "2026-12-21" }],
      resources: [
        { format: "CSV", url_type: "datastore", url: "https://x/dump" },
        { format: "CSV", url_type: "upload", url: "https://x/ds_1.csv" },
        { format: "JSON", url_type: "upload", url: "https://x/ds_1.json" },
      ],
      ...over,
    },
  });

  it("encuentra el CSV y su fecha, se llame como se llame", () => {
    expect(findCsv(response())).toEqual({ url: "https://x/ds_1.csv", updated: "2026-12-21" });
  });

  it("falla si cambia la licencia, el número de ficheros o la fecha", () => {
    expect(() => findCsv(response({ license_id: "other-closed" }))).toThrow("ya no tiene licencia");
    expect(() => findCsv(response({ resources: [] }))).toThrow("0 ficheros CSV");
    expect(() => findCsv(response({ extras: [] }))).toThrow("fecha rara");
    expect(() => findCsv({ success: false })).toThrow("no devuelve el conjunto");
  });
});

describe("la lectura del CSV", () => {
  it("quita el BOM y separa por punto y coma", () => {
    expect(parseRows("\uFEFFMes;Líneas\r\n2007-01;12\r\n2007-02;\r\n")).toEqual([{ Mes: "2007-01", Líneas: "12" }, { Mes: "2007-02", Líneas: "" }]);
    expect(() => parseRows("a;b\n1;2;3")).toThrow("3 columnas");
    expect(() => parseRows('a;b\n"1;2";3')).toThrow("comillas");
  });

  it("lee los decimales con coma y no convierte un hueco en cero", () => {
    expect(parseRate("13,5")).toBe(13.5);
    expect(parseRate("12")).toBe(12);
    expect(parseLines("19840")).toBe(19840);
    for (const text of ["", "N/A", "1.234", "-5"]) expect(() => parseLines(text)).toThrow("raro");
    for (const text of ["", "13.5"]) expect(() => parseRate(text)).toThrow("rara");
  });
});

describe("buildBroadband", () => {
  it("suma una vez a cada operador y junta las tecnologías menores", () => {
    const data = build();
    expect(data.months).toHaveLength(14);
    expect(data.spain.fibre.at(-1)).toBe(18_000_000);
    expect(data.spain.cable.at(-1)).toBe(1_560_000);
    expect(data.spain.other.at(-1)).toBe(440_000);
    expect(data.rate).toBeCloseTo((20_000_000 / PEOPLE) * 100, 1);
    expect(data.year).toBe(2007);
    expect(data.provinces["15"]).toEqual({ fibre: 350_000, adsl: null, cable: 30_000, other: 10_000, rate: expect.closeTo(39, 0) });
    expect(findProblem(data, null, TODAY)).toBeNull();
  });

  it("deja un hueco, nunca un cero, en la tecnología que la fuente no trae", () => {
    const { adsl } = build().spain;
    expect(adsl.slice(0, 6)).toEqual([4000, 4000, 4000, 4000, 4000, null]);
    expect(adsl.at(-1)).toBeNull();
  });

  it("no cuenta los demás servicios del fichero", () => {
    const [monthly, yearly] = files();
    const wholesale = { ...month(LAST, "N/A", "N/A", 9_000_000), Servicio: "Banda ancha fija mayorista" };
    expect(buildBroadband([...monthly, wholesale], yearly, UPDATED)).toEqual(build());
  });

  it("falla con un total, una fila repetida, un nombre nuevo o un mes que falta", () => {
    const [monthly, yearly] = files();
    const withRow = (row) => () => buildBroadband([...monthly, row], yearly, UPDATED);
    expect(withRow(month(LAST, "Total", "FTTH", 1))).toThrow("sin operador");
    expect(withRow(month(LAST, "N/A", "FTTH", 1))).toThrow("sin operador");
    expect(withRow(monthly[0])).toThrow("fila repetida");
    expect(withRow(month(LAST, "DIGI", "Satélite", 1))).toThrow("tecnología desconocida");
    expect(() => build((r) => (r.Mes === "2007-08" ? null : r))).toThrow("falta el mes 2007-08");
    expect(() => build((r) => (r.Provincia === "Teruel" ? { ...r, Provincia: "Teruel capital" } : r))).toThrow("provincia desconocida");
    expect(() => buildBroadband([], yearly, UPDATED)).toThrow("no hay ninguna línea");
  });

  it("deduce la población de las tasas, y falla si dejan de ir por habitantes", () => {
    const rows = [{ lines: 18388, rate: 13.5 }, { lines: 13439, rate: 9.9 }, { lines: 2774, rate: 2 }];
    // Los habitantes de Teruel el 1 de enero de 2025, según el INE: 136.091.
    expect(Math.abs(impliedPopulation(rows, "Teruel") / 136_091 - 1)).toBeLessThan(0.005);
    expect(() => impliedPopulation([...rows, { lines: 20_000, rate: 40 }], "Teruel")).toThrow("no cuadran con una misma población");
  });
});

describe("findProblem", () => {
  const set = (match, lines) => (row) => (match(row) ? { ...row, "Líneas (Núm)": String(lines), "Tasa de Penetración (%)": rate(lines, PEOPLE) } : row);

  it("no publica si falta un operador grande o una tecnología entera", () => {
    expect(problem((r) => (r.Mes === LAST && r.Operador === "DIGI" ? null : r))).toContain("el total pasa de 20000000 a 14000000");
    expect(problem((r) => (r.Mes === LAST && r["Tecnología de Acceso"] === "Otros accesos banda ancha fija" ? null : r))).toBeNull();
    expect(problem((r) => (r.Mes === LAST && ["Otros accesos banda ancha fija", "WIFI-WIMAX-LMDS"].includes(r["Tecnología de Acceso"]) ? null : r))).toContain("no hay líneas de Otras");
  });

  it("no publica un mes sin terminar ni uno anterior al publicado", () => {
    expect(findProblem(build(), null, "2008-02-28")).toContain("aún no ha terminado");
    const data = build();
    expect(findProblem(data, { ...data, months: [...data.months, "2008-03"] }, TODAY)).toContain("lo publicado, hasta 2008-03");
    expect(findProblem(data, { ...data, year: 2008 }, TODAY)).toContain("lo publicado, de 2008");
  });

  it("exige las 52 provincias, con fibra, y que cuadren con España", () => {
    expect(problem((r) => (r.Provincia === "Soria" ? null : r))).toBe("faltan provincias en 2007: Soria");
    expect(problem((r) => (r.Provincia === "Soria" && r["Tecnología de Acceso BAF"].includes("FTTH") ? null : r))).toContain("la fibra de Soria");
    // Falta DIGI en el fichero de las provincias: cada una sigue siendo verosímil, pero la suma no llega.
    expect(problem((r) => (r.Provincia && r.Operador === "DIGI" ? null : r))).toContain("las provincias suman");
  });

  it("admite correcciones pequeñas de lo publicado, pero no que desaparezca", () => {
    const published = build();
    const revised = build(set((r) => r.Mes === "2007-09" && r.Operador === "DIGI", 6_100_000));
    expect(findProblem(revised, published, TODAY)).toBeNull();
    expect(revisedMonths(revised, published)).toEqual(["2007-09"]);
    expect(problem((r) => (r["Tecnología de Acceso"] === "xDSL" && r.Mes === "2007-03" ? null : r), published)).toContain("desaparecen las líneas de ADSL de 2007-03");
    const before = { ...published, spain: { ...published.spain, fibre: published.spain.fibre.map((v) => v * 0.9) } };
    expect(findProblem(published, before, TODAY)).toContain("ya publicado, cambia");
  });
});

describe("el fichero publicado", () => {
  const text = readFileSync("public/data/banda-ancha.json", "utf8");
  const data = JSON.parse(text);

  it("cumple las reglas, no pesa de más y tiene una serie por línea", () => {
    expect(findProblem(data, null, `${addMonths(data.months.at(-1), 1)}-28`)).toBeNull();
    expect(Buffer.byteLength(text)).toBeLessThan(MAX_BYTES);
    expect(serialize(data)).toBe(text);
  });

  it("dice de quién es, qué se ha cambiado y que se comparte con la misma licencia", () => {
    expect(data.source).toEqual(SOURCE);
    expect(data.source.changes).toContain("misma licencia, CC BY-SA 4.0");
  });

  it("da las cifras de la nota de prensa de la CNMC de octubre de 2026", () => {
    // «20,22 millones» de conexiones y «57.879 nuevas líneas» de fibra (nota del 21/12/2026). Puede corregirse un poco.
    const i = data.months.indexOf("2026-10");
    const total = ["fibre", "adsl", "cable", "other"].reduce((sum, key) => sum + (data.spain[key][i] ?? 0), 0);
    expect(Math.abs(total / 20_220_000 - 1)).toBeLessThan(0.02);
    expect(data.spain.fibre[i]).toBeGreaterThan(18_000_000);
  });
});
