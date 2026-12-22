import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROVINCE_CODES, findProblem, nextQuarter, parseValue, readCsv, revisions, sameValues, serialize } from "./vivienda.mjs";

const HEADER = "NIVEL_TERRITORIAL;COD_CCAA;NOM_CCAA;COD_PROV;NOM_PROV;ANIO;TRIMESTRE;VALOR_TASADO_EUR_M2";
const QUARTERS = ["1995-Q1", "1995-Q2", "1995-Q3"];
const TODAY = "1995-12-01";

/** Un CSV como el del Ministerio, con tres trimestres; `values` cambia los de un código. */
function csv(values = {}) {
  const lines = ["CCAA;01;Andalucía;;;1995;1;513.4"];
  for (const code of ["00", ...PROVINCE_CODES]) {
    QUARTERS.forEach((quarter, i) => {
      const value = values[code]?.[i] ?? (code === "01" ? "900" : code === "02" ? "500" : "670.8");
      lines.push(`PROVINCIA;01;Comunidad;${code};Provincia;1995;${quarter.at(-1)};${value}`);
    });
  }
  return `\uFEFF${[HEADER, ...lines].join("\r\n")}\r\n`;
}

describe("parseValue", () => {
  it("lee los decimales con punto o con coma", () => {
    expect(parseValue("1456.2")).toBe(1456.2);
    expect(parseValue("1456,2")).toBe(1456.2);
  });

  it("deja los huecos como huecos, nunca como ceros", () => {
    for (const gap of ["0", "0.0", "", " ", "n.r", "n.r."]) expect(parseValue(gap), gap).toBeNull();
  });

  it("no da por hueco una marca que no conoce", () => {
    expect(() => parseValue("..")).toThrow("no es un valor");
    expect(() => parseValue("-12")).toThrow("no es un valor");
  });
});

describe("nextQuarter", () => {
  it("pasa de año tras el cuarto", () => {
    expect(nextQuarter("1995-Q3")).toBe("1995-Q4");
    expect(nextQuarter("1995-Q4")).toBe("1996-Q1");
  });
});

describe("readCsv", () => {
  it("da España y las 52 provincias, sin las comunidades", () => {
    const data = readCsv(csv({ 51: ["0", "0", "1221"] }));
    expect(data.quarters).toEqual(QUARTERS);
    expect(data.spain).toEqual([670.8, 670.8, 670.8]);
    expect(Object.keys(data.provinces)).toHaveLength(52);
    expect(data.provinces["51"]).toEqual([null, null, 1221]);
  });

  it("falla si cambian las columnas o el fichero llega vacío o cortado", () => {
    expect(() => readCsv("<html></html>")).toThrow("columnas");
    expect(() => readCsv(`${HEADER}\n`)).toThrow("no trae datos");
    expect(() => readCsv(csv().slice(0, -20))).toThrow("cortada");
  });

  it("falla si falta o se repite una línea, o si aparece otra provincia", () => {
    const lines = csv().trim().split("\r\n");
    expect(() => readCsv(lines.slice(0, -1).join("\n"))).toThrow("falta la línea de la provincia 52 en 1995-Q3");
    expect(() => readCsv([...lines, lines.at(-1)].join("\n"))).toThrow("se repite");
    expect(() => readCsv([...lines, "PROVINCIA;20;Otra;53;Otra;1995;1;700"].join("\n"))).toThrow("se esperaban");
  });
});

describe("findProblem", () => {
  const good = readCsv(csv());

  it("acepta datos razonables, con algún hueco", () => {
    expect(findProblem(good, null, TODAY)).toBeNull();
    expect(findProblem(good, good, TODAY)).toBeNull();
    expect(findProblem(readCsv(csv({ 44: ["670", "0", "0"] })), null, TODAY)).toBeNull();
  });

  it("rechaza valores y saltos inverosímiles", () => {
    expect(findProblem(readCsv(csv({ 28: ["67080", "67080", "67080"] })), null, TODAY)).toMatch("28 trae 67080 €/m²");
    expect(findProblem(readCsv(csv({ 28: ["700", "700", "1000"] })), null, TODAY)).toMatch("28 pasa de 700 a 1000");
    expect(findProblem(readCsv(csv({ "00": ["700", "700", "800"] })), null, TODAY)).toMatch("España pasa de 700 a 800");
  });

  it("rechaza que falte España o demasiadas provincias", () => {
    expect(findProblem(readCsv(csv({ "00": ["700", "0", "700"] })), null, TODAY)).toMatch("España en 1995-Q2");
    const gaps = Object.fromEntries(PROVINCE_CODES.slice(0, 8).map((code) => [code, ["600", "600", "0"]]));
    expect(findProblem(readCsv(csv(gaps)), null, TODAY)).toMatch("faltan 8 provincias");
  });

  it("rechaza una media de España fuera de la de las provincias", () => {
    expect(findProblem(readCsv(csv({ "00": ["950", "950", "950"] })), null, TODAY)).toMatch("no cuadra");
  });

  it("rechaza un trimestre sin terminar o anterior al publicado", () => {
    expect(findProblem(good, null, "1995-09-30")).toMatch("aún no ha terminado");
    expect(findProblem(good, { ...good, quarters: [...QUARTERS, "1995-Q4"] }, TODAY)).toMatch("ya está publicado 1995-Q4");
  });

  it("acepta alguna revisión, pero no que cambie todo", () => {
    expect(findProblem(readCsv(csv({ 28: ["671", "671", "671"] })), good, TODAY)).toBeNull();
    const other = Object.fromEntries(PROVINCE_CODES.slice(0, 20).map((code) => [code, ["680", "680", "680"]]));
    expect(findProblem(readCsv(csv(other)), good, TODAY)).toMatch("valores ya publicados");
  });
});

describe("revisions y sameValues", () => {
  it("cuentan lo que cambia en los trimestres ya publicados", () => {
    const before = readCsv(csv());
    const after = readCsv(csv({ 28: ["671", "670.8", "0"] }));
    expect(revisions(after, before)).toEqual({ revised: 2, total: 159 });
    expect(sameValues(after, before)).toBe(false);
    expect(sameValues({ ...before, updated: "1996-01-01" }, before)).toBe(true);
  });
});

describe("el fichero publicado", () => {
  const text = readFileSync("public/data/vivienda.json", "utf8");
  const data = JSON.parse(text);

  it("es el que escribe el script y pasa sus comprobaciones", () => {
    expect(serialize(data)).toBe(text);
    expect(findProblem(data, null, new Date().toISOString().slice(0, 10))).toBeNull();
  });

  it("conserva los huecos y los valores del XLS del Ministerio", () => {
    const at = (code, quarter) => data.provinces[code][data.quarters.indexOf(quarter)];
    // «n.r» en el XLS.
    expect(at("44", "2011-Q2")).toBeNull();
    expect(at("42", "2012-Q3")).toBeNull();
    expect(at("52", "2013-Q3")).toBeNull();
    // En blanco: Ceuta y Melilla empiezan en 2004.
    expect(at("51", "2003-Q4")).toBeNull();
    expect(at("51", "2004-Q1")).toBe(1221);
    expect(at("28", "2008-Q1")).toBe(3004.8);
    expect(at("23", "1995-Q1")).toBe(375.8);
    expect(at("28", "2026-Q2")).toBe(4089.6);
    expect(data.spain[data.quarters.indexOf("2026-Q2")]).toBe(2355);
    expect(text).not.toMatch(/[[,]0[\],]/);
  });
});
