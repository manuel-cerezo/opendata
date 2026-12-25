import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COMMUNITIES, weeksIn } from "../src/constants/deaths.ts";
import { MAX_BYTES, SERIES, buildDeaths, findProblem, readSeries, serialize, tableDate, weeksUntil } from "./defunciones.mjs";

const UPDATED = "2026-12-23";
const TODAY = "2026-12-25";

/**
 * Las respuestas de la API: las comunidades con 400 muertes por semana (Ceuta y Melilla, 10) y 40 no
 * residentes, de 2017 a la semana 49 de 2026, con las que faltan de 2026 rellenas con 0, como hace el INE.
 */
function answers(change = (_, __, value) => value) {
  return SERIES.map(({ cod, ine }, i) => {
    const small = ["Ceuta", "Melilla"].includes(ine);
    const usual = i === 0 ? 17 * 400 + 2 * 10 + 40 : ine === "No residente" ? 40 : small ? 10 : 400;
    const Data = [];
    for (let year = 2017; year <= 2026; year++) {
      for (let week = 1; week <= weeksIn(year); week++) {
        const value = year === 2026 && week > 49 ? 0 : usual;
        Data.push({ Anyo: year, FK_Periodo: 28 + week, FK_TipoDato: year === 2026 ? 5 : 1, Valor: change(ine, `${year}-${week}`, value) });
      }
    }
    return { COD: cod, Nombre: `${ine}. Total. Todas las edades. Dato base. `, Data };
  });
}

const build = (change) => buildDeaths(answers(change), UPDATED);

describe("tableDate", () => {
  it("lee el día en que el INE actualizó la tabla", () => {
    expect(tableDate([{ Id: 35177, Ultima_Modificacion: "Wed Dec 23 09:00:00 CET 2026" }])).toBe("2026-12-23");
    expect(tableDate([{ Id: 35177, Ultima_Modificacion: "Wed Apr 8 11:45:00 CEST 2026" }])).toBe("2026-04-08");
  });

  it("falla si la tabla no está o no trae fecha", () => {
    expect(() => tableDate([])).toThrow("35177");
    expect(() => tableDate([{ Id: 35177, Ultima_Modificacion: "null" }])).toThrow("no dice cuándo");
  });
});

describe("readSeries", () => {
  it("no acepta una serie que no es la pedida", () => {
    const [spain] = answers();
    expect(readSeries(spain, SERIES[0]).get("2026-W49")).toEqual({ value: 6860, definitive: false });
    expect(() => readSeries({ ...spain, Nombre: "Total Nacional. Hombres. Todas las edades. Dato base. " }, SERIES[0])).toThrow("no es la de");
    expect(() => readSeries(spain, SERIES[1])).toThrow("Andalucía");
  });
});

describe("weeksUntil", () => {
  it("tiene en cuenta los años de 53 semanas", () => {
    const weeks = weeksUntil(2020, "2021-W02");
    expect(weeks).toHaveLength(55);
    expect(weeks.slice(-3)).toEqual(["2020-W53", "2021-W01", "2021-W02"]);
  });
});

describe("buildDeaths", () => {
  it("quita las semanas sin publicar, que el INE rellena con 0, y se queda con los años necesarios", () => {
    const data = build();
    expect(data.weeks.at(-1)).toBe("2026-W49");
    // Para las semanas de 2025 hacen falta 2018, 2019, 2022, 2023 y 2024.
    expect(data.weeks[0]).toBe("2018-W01");
    expect(data.provisionalFrom).toBe("2026-W01");
    expect(data.spain).toHaveLength(data.weeks.length);
    expect(Object.keys(data.communities)).toHaveLength(COMMUNITIES.length);
    expect(findProblem(data, null, TODAY)).toBeNull();
  });

  it("deja un hueco, y nunca un cero, donde falta una semana", () => {
    const zero = build((ine, week, value) => (ine === "Total Nacional" && week === "2026-20" ? 0 : value));
    const missing = build((ine, week, value) => (ine === "Galicia" && week === "2026-20" ? null : value));
    const index = zero.weeks.indexOf("2026-W20");
    expect(zero.spain[index]).toBeNull();
    expect(missing.communities["12"][index]).toBeNull();
    expect(findProblem(zero, null, TODAY)).toContain("2026-W20");
    expect(findProblem(missing, null, TODAY)).toBe("Galicia trae null defunciones en 2026-W20");
  });
});

describe("findProblem", () => {
  it("exige que las comunidades y los no residentes sumen el total", () => {
    expect(findProblem(build((ine, week, v) => (ine === "Aragón" && week === "2026-30" ? 300 : v)), null, TODAY)).toContain("suman");
    const data = build();
    delete data.communities["19"];
    expect(findProblem(data, null, TODAY)).toBe("hay 18 comunidades y no 19");
  });

  it("no publica una última semana a medio contar", () => {
    const half = build((ine, week, v) => (week === "2026-49" ? Math.round(v * 0.75) : v));
    expect(findProblem(half, null, TODAY)).toMatch(/España trae \d+ defunciones en 2026-W49, muy por debajo/);
    // Solo falta casi toda una comunidad: España apenas lo nota.
    const one = build((ine, week, v) => (week === "2026-49" && ine === "Galicia" ? 100 : week === "2026-49" && ine === "Total Nacional" ? v - 300 : v));
    expect(findProblem(one, null, TODAY)).toMatch(/Galicia trae 100/);
  });

  it("acepta una semana con muchas muertes, y un cero solo donde puede ser verdad", () => {
    const change = (name, value) => (ine, week, v) => {
      if (week !== "2026-31") return v;
      return ine === name ? value : ine === "Total Nacional" ? v + value - (name === "Ceuta" ? 10 : 400) : v;
    };
    expect(findProblem(build(change("Ceuta", 86)), null, TODAY)).toBeNull();
    expect(findProblem(build(change("Ceuta", 0)), null, TODAY)).toBeNull();
    expect(findProblem(build(change("Galicia", 0)), null, TODAY)).toBe("Galicia trae una semana con cero defunciones");
  });

  it("no retrocede ni acepta fechas imposibles", () => {
    const data = build();
    expect(findProblem(data, { ...data, updated: "2027-01-20" }, "2027-01-21")).toContain("anterior");
    expect(findProblem(data, { ...data, weeks: [...data.weeks, "2026-W50"] }, TODAY)).toContain("2026-W50");
    expect(findProblem(data, null, "2026-12-01")).toContain("aún no ha llegado");
    expect(findProblem({ ...data, updated: "2026-12-05" }, null, TODAY)).toContain("no había terminado");
  });

  it("acepta las revisiones pequeñas de lo publicado y no las grandes", () => {
    const published = build();
    const revise = (factor) => ({ ...published, spain: published.spain.map((v, i) => (i === 100 ? Math.round(v * factor) : v)) });
    expect(findProblem(published, revise(1.01), TODAY)).toBeNull();
    expect(findProblem(published, revise(1.2), TODAY)).toContain("ya publicada");
  });
});

describe("el fichero publicado", () => {
  const text = readFileSync("public/data/defunciones.json", "utf8");
  const data = JSON.parse(text);

  it("cumple las reglas, no pesa de más y tiene una serie por línea", () => {
    expect(findProblem(data, null, data.updated)).toBeNull();
    expect(Buffer.byteLength(text)).toBeLessThan(MAX_BYTES);
    expect(serialize(data)).toBe(text);
  });
});
