import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PROVINCE_CODES,
  findProblem,
  modifiedDate,
  naturalName,
  oddSexes,
  readPublished,
  readTable,
  revisions,
  searchIndex,
  serializeIndex,
  serializeProvince,
  serializeSummary,
  summary,
  withSexes,
  yearsUntil,
} from "./padron.mjs";

/** Una serie como las de DATOS_TABLA/29005?tv=18:451&tip=M; `values` va por año. */
const series = (code, name, values, changes = {}) => ({
  COD: `DPOP${code}`,
  Nombre: `${name}. Total. Total habitantes. Personas. `,
  MetaData: [
    { Id: 1, FK_Variable: 19, Nombre: name, Codigo: code },
    { Id: 451, FK_Variable: 18, Nombre: "Total", Codigo: "0" },
  ],
  Data: Object.entries(values)
    .map(([year, value]) => ({ Anyo: Number(year), FK_Periodo: 28, Valor: value }))
    .reverse(),
  ...changes,
});

/** La misma serie, de hombres o de mujeres. */
const sexSeries = (sex, code, values) => series(code, "Un pueblo", values, { Nombre: `Un pueblo. ${sex}. Total habitantes. Personas. ` });

const published = () => readPublished(PROVINCE_CODES.map((code) => JSON.parse(readFileSync(`public/data/padron/${code}.json`, "utf8"))));
// El día de Navidad del último año publicado: la acción anual pasa estas pruebas con los datos nuevos.
const LAST = published().years.at(-1);
const TODAY = `${LAST}-12-25`;
/** Una copia de lo publicado, para estropearla. */
const broken = (change) => {
  const data = structuredClone(published());
  change(data);
  return data;
};

describe("naturalName", () => {
  it("pone el artículo delante, también en los bilingües", () => {
    expect(naturalName("Coruña, A")).toBe("A Coruña");
    expect(naturalName("Rozas de Madrid, Las")).toBe("Las Rozas de Madrid");
    expect(naturalName("Hospitalet de Llobregat, L'")).toBe("L'Hospitalet de Llobregat");
    expect(naturalName("Vila Joiosa, la/Villajoyosa")).toBe("La Vila Joiosa/Villajoyosa");
    expect(naturalName("Orxa, l'/Lorcha")).toBe("L'Orxa/Lorcha");
    expect(naturalName("Alqueries, les/Alquerías del Niño Perdido")).toBe("Les Alqueries/Alquerías del Niño Perdido");
  });

  it("no toca los nombres con comas que no son de un artículo", () => {
    for (const name of ["Cruïlles, Monells i Sant Sadurní de l'Heura", "Castell d'Aro, Platja d'Aro i s'Agaró", "Donostia/San Sebastián", "Madrid"]) {
      expect(naturalName(name)).toBe(name);
    }
  });

  it("quita los espacios y tabuladores que sobran", () => {
    expect(naturalName("Zarza-Perrunal, La\t")).toBe("La Zarza-Perrunal");
  });
});

describe("modifiedDate", () => {
  it("lee la fecha de la API sin depender del huso", () => {
    expect(modifiedDate("Fri Dec 04 11:00:00 CET 2026")).toBe("2026-12-04");
    expect(modifiedDate("Wed Jul 01 00:00:00 CEST 2026")).toBe("2026-07-01");
    expect(() => modifiedDate("04/12/2026")).toThrow("fecha rara");
    expect(() => modifiedDate(undefined)).toThrow("fecha rara");
  });
});

describe("readTable", () => {
  it("ordena los años y los códigos, y deja 1997 fuera", () => {
    const { years, municipalities } = readTable([series("10001", "Abadía", { 1996: 10, 1998: 12, 1999: 11 }), series("01001", "Alegría", { 1996: 5, 1998: 6, 1999: 7 })]);
    expect(years).toEqual([1996, 1998, 1999]);
    expect(Object.values(municipalities).map((m) => m.population)).toContainEqual([10, 12, 11]);
    expect(serializeProvince("01", { years, municipalities })).toContain('"01001": ["Alegría",[5,6,7],null]');
  });

  it("deja en blanco los años sin dato, nunca a cero, y quita los códigos sin ninguno", () => {
    const { municipalities } = readTable([
      series("36011", "Cerdedo", { 1996: 10, 1998: 12 }),
      series("36902", "Cerdedo-Cotobade", { 1999: 20 }),
      series("36001", "Arbo", { 1996: 3, 1998: null, 1999: 4 }),
      series("17122", "Palmerola", {}),
    ]);
    expect(municipalities["36011"].population).toEqual([10, 12, null]);
    expect(municipalities["36902"].population).toEqual([null, null, 20]);
    expect(municipalities["36001"].population).toEqual([3, null, 4]);
    expect(municipalities).not.toHaveProperty("17122");
  });

  it("falla si la respuesta no tiene la forma esperada", () => {
    const good = { 1996: 1, 1998: 2 };
    expect(() => readTable({ status: "No existe la tabla" })).toThrow("no devuelve la tabla");
    expect(() => readTable([series("280", "Madrid", good)])).toThrow("de qué municipio");
    expect(() => readTable([series("28079", "Madrid", good, { Nombre: "Madrid. Hombres. Total habitantes. " })])).toThrow("no es «Total» del total de habitantes");
    expect(() => readTable([series("28079", "Madrid", good), series("28079", "Madrid", good)])).toThrow("se repite");
    expect(() => readTable([series("28079", "Madrid", { ...good, 1997: 3 })])).toThrow("1997");
    expect(() => readTable([series("28079", "Madrid", good, { Data: [{ Anyo: 1996, FK_Periodo: 1, Valor: 3 }] })])).toThrow("no es anual");
  });

  it("lee una tabla del tamaño de la del INE", () => {
    const values = Object.fromEntries(yearsUntil(2026).map((year) => [year, 100]));
    const table = Array.from({ length: 8200 }, (_, i) => series(String(i + 1001).padStart(5, "0"), "Un pueblo", values));
    expect(Object.keys(readTable(table).municipalities)).toHaveLength(8200);
  });
});

describe("withSexes", () => {
  const data = readTable([
    series("01001", "Alegría", { 1996: 5, 1998: 6 }),
    series("01002", "Amurrio", { 1996: 5, 1998: 7 }),
    series("01003", "Aramaio", { 1996: 5, 1998: 8 }),
    series("36011", "Cerdedo", { 1996: 5 }),
  ]);
  const men = [sexSeries("Hombres", "01001", { 1998: 2 }), sexSeries("Hombres", "01002", { 1998: 3 }), sexSeries("Hombres", "01003", { 1996: 3 }), sexSeries("Hombres", "36011", {})];
  const women = [sexSeries("Mujeres", "01001", { 1998: 4 }), sexSeries("Mujeres", "01002", { 1998: null }), sexSeries("Mujeres", "01003", { 1998: 5 })];
  const { municipalities } = withSexes(data, men, women);

  it("añade los del último año, y nada si falta uno o es de otro año", () => {
    expect(municipalities["01001"].sexes).toEqual([2, 4]);
    for (const code of ["01002", "01003", "36011"]) expect(municipalities[code].sexes, code).toBeNull();
  });

  it("no confunde un cero del INE con un dato que falta", () => {
    const one = readTable([series("01001", "Alegría", { 1998: 4 })]);
    expect(withSexes(one, [sexSeries("Hombres", "01001", { 1998: 4 })], [sexSeries("Mujeres", "01001", { 1998: 0 })]).municipalities["01001"].sexes).toEqual([4, 0]);
  });

  it("falla si las tablas van cambiadas", () => {
    expect(() => withSexes(data, women, men)).toThrow("no es «Hombres»");
  });

  it("señala los que faltan o no suman el total, sin contar los que ya no existen", () => {
    expect(oddSexes({ municipalities }).map(([code]) => code)).toEqual(["01002", "01003"]);
    expect(oddSexes({ municipalities: { "01001": { population: [7], sexes: [2, 4] } } })).toHaveLength(1);
  });
});

describe("findProblem", () => {
  it("acepta lo publicado, solo y comparado consigo mismo", () => {
    expect(findProblem(published(), null, TODAY)).toBeNull();
    expect(findProblem(published(), published(), TODAY)).toBeNull();
  });

  it("rechaza un cero, un decimal y un hueco en mitad de una serie", () => {
    const set = (value) => broken((d) => (d.municipalities["28079"].population[5] = value));
    expect(findProblem(set(0), null, TODAY)).toBe("Madrid (28079) trae 0 habitantes en 2002");
    expect(findProblem(set(10.5), null, TODAY)).toMatch("trae 10.5 habitantes");
    expect(findProblem(set(null), null, TODAY)).toBe("a Madrid (28079) le falta 2002");
  });

  it("rechaza una descarga a medias", () => {
    const cut = broken((d) => {
      for (const code of Object.keys(d.municipalities).slice(-200)) delete d.municipalities[code];
    });
    expect(findProblem(cut, null, TODAY)).toMatch(/hay \d+ municipios con dato en 1996/);
    // Aunque falte uno solo, si ya estaba publicado.
    const one = broken((d) => delete d.municipalities["26154"]);
    expect(findProblem(one, null, TODAY)).toBeNull();
    expect(findProblem(one, published(), TODAY)).toMatch("faltan 1 municipios ya publicados, como Torremontalbo (26154)");
  });

  it("rechaza que muchos municipios se queden sin el último año", () => {
    const late = broken((d) => {
      for (const code of Object.keys(d.municipalities).slice(0, 40)) d.municipalities[code].population[d.years.length - 1] = null;
    });
    expect(findProblem(late, null, TODAY)).toMatch("aparecen o desaparecen 40 municipios");
  });

  it("rechaza saltos inverosímiles", () => {
    const last = (code, factor) => broken((d) => {
      const { population } = d.municipalities[code];
      population[population.length - 1] = Math.round(population.at(-2) * factor);
    });
    expect(findProblem(last("28065", 1.6), null, TODAY)).toMatch(/^Getafe \(28065\) pasa de/);
    const ceuta = broken((d) => (d.municipalities["51001"].population[8] = 100_000));
    expect(findProblem(ceuta, null, TODAY)).toMatch(/^la provincia 51 pasa de/);
    const spain = broken((d) => {
      for (const { population } of Object.values(d.municipalities)) if (population[3] !== null) population[3] = Math.ceil(population[3] * 1.06);
    });
    expect(findProblem(spain, null, TODAY)).toMatch(/^España pasa de/);
  });

  it("rechaza que falten o no sumen los hombres y las mujeres de muchos municipios, no de uno", () => {
    const without = (count) => broken((d) => {
      for (const m of Object.values(d.municipalities).slice(0, count)) m.sexes = null;
    });
    expect(findProblem(without(1), published(), TODAY)).toBeNull();
    expect(findProblem(without(200), published(), TODAY)).toMatch(/^en 200 municipios faltan los hombres y las mujeres, o no suman/);
    const swapped = broken((d) => {
      for (const m of Object.values(d.municipalities)) if (m.sexes) m.sexes[1] += 1;
    });
    expect(findProblem(swapped, null, TODAY)).toMatch("no suman el total");
    expect(findProblem(broken((d) => (d.municipalities["28079"].sexes = [-1, 5])), null, TODAY)).toBe("Madrid (28079) trae -1 hombres y 5 mujeres");
  });

  it("rechaza un año futuro, uno anterior al publicado y demasiadas revisiones", () => {
    expect(findProblem(published(), null, `${LAST - 1}-12-31`)).toMatch("aún no ha empezado");
    const older = broken((d) => {
      d.years.pop();
      for (const m of Object.values(d.municipalities)) m.population.pop();
    });
    expect(findProblem(older, published(), TODAY)).toMatch("ya está publicado");
    const revised = broken((d) => {
      for (const { population } of Object.values(d.municipalities).slice(0, 1000)) for (let i = 0; i < 4; i++) population[i] &&= population[i] + 1;
    });
    expect(findProblem(revised, published(), TODAY)).toMatch(/cambian \d+ de los \d+ valores/);
  });
});

describe("revisions", () => {
  it("cuenta los valores que cambian, sin el año nuevo", () => {
    const before = { years: [1996, 1998], municipalities: { "01001": { name: "A", population: [1, 2] } } };
    const now = { years: [1996, 1998, 1999], municipalities: { "01001": { name: "A", population: [1, 3, 4] } } };
    expect(revisions(now, before)).toEqual({ revised: 1, total: 2 });
  });
});

describe("los ficheros", () => {
  const data = published();
  const read = (name) => readFileSync(`public/data/${name}`, "utf8");

  it("son los que escribe el script, cuadran entre sí y tienen todos los años", () => {
    const { updated } = JSON.parse(read("padron.json"));
    const totals = summary(data);
    expect(read("padron.json")).toBe(serializeSummary(updated, totals));
    expect(read("padron/municipios.json")).toBe(serializeIndex(data.years.at(-1), searchIndex(data)));
    expect(read("padron/09.json")).toBe(serializeProvince("09", data));
    expect(data.years).toEqual(yearsUntil(data.years.at(-1)));
    expect(totals.provinces.reduce((sum, [, p]) => sum + p.population.at(-1), 0)).toBe(totals.spain.population.at(-1));
    expect(totals.provinces.reduce((sum, [, p]) => sum + p.municipalities, 0)).toBe(totals.spain.municipalities);
  });

  it("traen hombres y mujeres que suman la población en todos los municipios, salvo unos pocos si el INE falla", () => {
    expect(oddSexes(data).length).toBeLessThanOrEqual(81);
    expect(data.municipalities["36012"].sexes).toBeNull();
    const [men, women] = data.municipalities["28079"].sexes;
    expect(men + women).toBe(data.municipalities["28079"].population.at(-1));
  });

  it("suman lo mismo que las cifras oficiales de España", () => {
    // Tabla 2852 del INE («Total Nacional»), que acaba en 2021.
    const total = (year) => summary(data).spain.population[data.years.indexOf(year)];
    expect(total(1998)).toBe(39_852_651);
    expect(total(2012)).toBe(47_265_321);
    expect(total(2021)).toBe(47_385_107);
  });
});
