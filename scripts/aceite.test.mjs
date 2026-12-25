import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OIL_GRADES, OIL_MARKETS, OIL_START, addDays } from "../src/constants/oliveOil.ts";
import { MARKET_WEEKS, MAX_BYTES, NATIONAL, buildOil, findProblem, parsePrice, readRecord, revisions, serialize } from "./aceite.mjs";

const LAST = "2005-12-12";
const TODAY = "2005-12-23";
const USUAL = { extra: 300, virgin: 280, lampante: 260 };

const spanish = (date) => date.split("-").reverse().join("/");

const record = (grade, market, week, price) => ({
  memberStateCode: "ES",
  memberStateName: "Spain",
  beginDate: spanish(week),
  endDate: spanish(addDays(week, 6)),
  price: `€${price.toFixed(2)}`,
  unit: "€/100kg",
  weekNumber: 1,
  product: OIL_GRADES.find((g) => g.key === grade).product,
  market,
  marketingYear: "2004/2005",
});

/** Las respuestas de la API, del primero al último, con lo que cambie `change` (null: sin registro). */
function build(change = (_, __, ___, price) => price) {
  const national = [];
  const local = [];
  for (const { key } of OIL_GRADES) {
    for (let week = OIL_START; week <= LAST; week = addDays(week, 7)) {
      const price = change(key, NATIONAL, week, USUAL[key]);
      if (price != null) national.push(record(key, NATIONAL, week, price));
      for (const { code, name } of OIL_MARKETS) {
        const at = change(key, name, week, USUAL[key] + 5);
        if (at != null) local.push(record(key, `${name} (${code})`, week, at));
      }
    }
  }
  return buildOil(national, local);
}

describe("parsePrice", () => {
  it("lee el texto de la API y rechaza lo demás", () => {
    expect(parsePrice("€342.00")).toBe(342);
    expect(parsePrice("€1,234.50")).toBe(1234.5);
    for (const text of ["342.00", "€342", "€342,00", "€-3.00", "", null]) expect(() => parsePrice(text)).toThrow("precio raro");
  });
});

describe("readRecord", () => {
  const good = record("extra", NATIONAL, "2005-01-03", 300);

  it("reconoce la semana, el mercado y la categoría", () => {
    expect(readRecord(good)).toEqual({ grade: "extra", week: "2005-01-03", market: NATIONAL, price: 300 });
    // La API escribe «Málaga(ES617)», sin espacio.
    expect(readRecord({ ...good, market: "Málaga(ES617)" }).market).toBe("ES617");
    expect(readRecord({ ...good, product: "Refined olive oil (up to 0.3%)" })).toBeNull();
  });

  it("falla si cambia la unidad, el país, la semana o el nombre del mercado", () => {
    expect(() => readRecord({ ...good, unit: "€/t" })).toThrow("unidad");
    expect(() => readRecord({ ...good, memberStateCode: "IT" })).toThrow("otro país");
    expect(() => readRecord({ ...good, beginDate: "04/01/2005" })).toThrow("lunes a domingo");
    expect(() => readRecord({ ...good, endDate: "10/01/2005" })).toThrow("lunes a domingo");
    expect(() => readRecord({ ...good, market: "España" })).toThrow("mercado desconocido");
  });
});

describe("buildOil", () => {
  it("da una fila por semana, sin saltos, y pasa las reglas", () => {
    const data = build();
    expect(data.weeks[0]).toBe(OIL_START);
    expect(data.weeks.at(-1)).toBe(LAST);
    expect(data.spain.extra).toHaveLength(data.weeks.length);
    expect(findProblem(data, null, TODAY)).toBeNull();
  });

  it("cuenta una vez la semana que viene en dos campañas, y falla si los precios no coinciden", () => {
    const base = OIL_GRADES.map(({ key }) => record(key, NATIONAL, OIL_START, 300));
    expect(buildOil([...base, base[0]], []).spain.extra).toEqual([300]);
    expect(() => buildOil([...base, record("extra", NATIONAL, OIL_START, 301)], [])).toThrow("dos precios");
  });

  it("deja un hueco, nunca un cero ni un precio repetido, donde falta una semana", () => {
    const data = build((_, market, week, price) => (market === NATIONAL && week === "2005-06-06" ? null : price));
    expect(data.spain.extra[data.weeks.indexOf("2005-06-06")]).toBeNull();
    expect(findProblem(data, null, TODAY)).toBeNull();
  });

  it("guarda de cada mercado su último precio con su semana, y olvida los viejos", () => {
    const old = addDays(LAST, -7 * MARKET_WEEKS);
    const data = build((_, market, week, price) =>
      (market === "Badajoz" && week > "2005-11-14") || (market === "Toledo" && week > old) ? null : price,
    );
    expect(data.markets.ES431.extra).toEqual({ week: "2005-11-14", price: 305 });
    expect(data.markets.ES425.extra).toBeNull();
    expect(data.markets.ES616.extra).toEqual({ week: LAST, price: 305 });
  });

  it("no acepta una respuesta sin medias nacionales", () => {
    expect(() => buildOil([], [])).toThrow("vacía");
  });
});

describe("findProblem", () => {
  const at = (grade, week, value) => build((g, market, w, price) => (market === NATIONAL && g === grade && w === week ? value : price));

  it("exige las tres categorías en la última semana, ya terminada", () => {
    expect(findProblem(at("lampante", LAST, null), null, TODAY)).toBe(`falta el precio de Lampante en la última semana (${LAST})`);
    expect(findProblem(build(), null, "2005-12-18")).toContain("aún no ha terminado");
  });

  it("no publica precios inverosímiles ni saltos imposibles", () => {
    expect(findProblem(at("extra", "2005-03-07", 30), null, TODAY)).toContain("trae 30");
    expect(findProblem(at("virgin", "2005-03-07", 420), null, TODAY)).toContain("pasa de 280 a 420");
  });

  it("no publica una descarga a medias", () => {
    const half = build((g, market, week, price) => (market === NATIONAL && week > "2005-03-01" && week < "2005-06-01" ? null : price));
    expect(findProblem(half, null, TODAY)).toContain("le faltan");
    const three = build((g, market, week, price) => (market === NATIONAL && week > "2005-03-01" && week < "2005-03-22" ? null : price));
    expect(findProblem(three, null, TODAY)).toBeNull();
    expect(findProblem(three, build(), TODAY)).toContain("le faltan 3 semanas");
  });

  it("compara la media con los mercados de la misma semana", () => {
    const off = build((_, market, __, price) => (market === NATIONAL ? price : price * 1.3));
    expect(findProblem(off, null, TODAY)).toContain("no cuadra con los mercados");
    const few = build((_, market, week, price) => (market !== NATIONAL && market !== "Jaén" && week === LAST ? null : price));
    expect(findProblem(few, null, TODAY)).toContain("solo 1 mercados");
  });

  it("no retrocede, no pierde precios y admite solo revisiones pequeñas", () => {
    const data = build();
    expect(findProblem(data, { ...data, weeks: [...data.weeks, addDays(LAST, 7)] }, TODAY)).toContain("lo publicado");
    const small = at("extra", "2005-06-06", 303);
    expect(revisions(small, data)).toEqual([{ name: "Virgen extra", week: "2005-06-06", before: 300, after: 303, change: expect.closeTo(0.01) }]);
    expect(findProblem(small, data, TODAY)).toBeNull();
    expect(findProblem(at("extra", "2005-06-06", 360), data, TODAY)).toContain("ya publicada");
    expect(findProblem(at("extra", "2005-06-06", null), data, TODAY)).toContain("desaparece");
    const all = build((_, market, __, price) => (market === NATIONAL ? price + 1 : price));
    expect(findProblem(all, data, TODAY)).toMatch(/^cambian \d+ precios/);
  });
});

describe("el fichero publicado", () => {
  const text = readFileSync("public/data/aceite.json", "utf8");
  const data = JSON.parse(text);

  it("cumple las reglas, no pesa de más y tiene una serie por línea", () => {
    expect(findProblem(data, null, addDays(data.weeks.at(-1), 7))).toBeNull();
    expect(Buffer.byteLength(text)).toBeLessThan(MAX_BYTES);
    expect(serialize(data)).toBe(text);
  });
});
