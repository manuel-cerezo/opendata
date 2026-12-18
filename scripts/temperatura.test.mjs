import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  addDays,
  buildTemperature,
  dailyNormal,
  findProblem,
  lastDay,
  MIN_DAYS,
  normalsIdOf,
  parseNumber,
  PLACES,
  serialize,
} from "./temperatura.mjs";

/** Enero a 0 °C, febrero a 10, y así de diez en diez hasta diciembre a 110. */
const RAMP = Array.from({ length: 12 }, (_, i) => i * 10);
const FLAT = Array(12).fill(10);

describe("parseNumber", () => {
  it("lee la coma decimal de AEMET y deja fuera lo que no es número", () => {
    expect(parseNumber("7,6")).toBe(7.6);
    expect(parseNumber("-0,1")).toBe(-0.1);
    expect(parseNumber("12.7")).toBe(12.7);
    expect(parseNumber("")).toBeNull();
    expect(parseNumber("Ip")).toBeNull();
    expect(parseNumber(undefined)).toBeNull();
  });
});

describe("addDays", () => {
  it("cruza meses y años", () => {
    expect(addDays("2026-12-14", -6)).toBe("2026-12-08");
    expect(addDays("2027-01-03", -6)).toBe("2026-12-28");
  });
});

describe("dailyNormal", () => {
  it("da la media del mes en su centro", () => {
    // El centro de enero es el mediodía del 16.
    expect(dailyNormal(RAMP, "2026-01-16")).toBeCloseTo(0, 6);
    expect(dailyNormal(FLAT, "2026-07-01")).toBe(10);
  });

  it("va en línea recta de un mes al siguiente", () => {
    const start = dailyNormal(RAMP, "2026-03-20");
    const end = dailyNormal(RAMP, "2026-03-22");
    expect(dailyNormal(RAMP, "2026-03-21")).toBeCloseTo((start + end) / 2, 6);
    expect(start).toBeGreaterThan(20);
    expect(end).toBeLessThan(30);
  });

  it("pasa de diciembre a enero en los dos sentidos", () => {
    // Entre el centro de diciembre (110) y el de enero (0) del año siguiente, el 31 de
    // diciembre y el 1 de enero quedan casi en medio.
    expect(dailyNormal(RAMP, "2026-12-31")).toBeCloseTo(55 + 110 / 31 / 2, 0);
    expect(dailyNormal(RAMP, "2027-01-01")).toBeCloseTo(55 - 110 / 31 / 2, 0);
    expect(dailyNormal(RAMP, "2026-12-20")).toBeLessThan(110);
    expect(dailyNormal(RAMP, "2026-01-05")).toBeGreaterThan(0);
  });
});

const places = [
  { name: "Uno", code: "01", basin: "Tajo", station: "Uno", id: "A", lat: 40, lon: -3 },
  { name: "Dos", code: "02", basin: "Tajo", station: "Dos", id: "B", normalsId: "BB", lat: 41, lon: -4 },
  { name: "Tres", code: null, basin: "La Palma", station: "Tres", id: "C", lat: 28, lon: -17 },
];
const week = Array.from({ length: 7 }, (_, i) => addDays("2026-12-08", i));
const rows = [
  ...week.map((date) => ({ id: "A", date, temp: 12 })),
  ...week.map((date, i) => ({ id: "B", date, temp: i === 0 ? null : 7 })),
  // Solo cinco días: no basta.
  ...week.slice(0, 5).map((date) => ({ id: "C", date, temp: 20 })),
  // Fuera de la semana: no cuenta.
  { id: "A", date: "2026-12-07", temp: 40 },
  { id: "A", date: "2026-12-15", temp: 40 },
];

describe("lastDay", () => {
  it("es el último día con dato en casi todas las estaciones", () => {
    expect(lastDay(rows, ["A", "B"])).toBe("2026-12-14");
    // Con dos de tres (C acaba el 12) no basta.
    expect(lastDay(rows, ["A", "B", "C"])).toBe("2026-12-12");
    // Ni con una de dos.
    expect(lastDay([...rows, { id: "A", date: "2026-12-16", temp: 1 }], ["A", "B"])).toBe("2026-12-14");
    expect(lastDay([], ["A"])).toBeNull();
  });
});

describe("buildTemperature", () => {
  const snapshot = buildTemperature(places, { A: FLAT, BB: FLAT, C: FLAT }, rows, "2026-12-14");

  it("da la media de la semana y lo normal de esos días", () => {
    expect(snapshot.from).toBe("2026-12-08");
    expect(snapshot.to).toBe("2026-12-14");
    expect(snapshot.places[0]).toMatchObject({ name: "Uno", temp: 12, normal: 10 });
  });

  it("acepta un día de menos y usa las normales de la estación que las tiene", () => {
    expect(MIN_DAYS).toBe(6);
    expect(snapshot.places[1]).toMatchObject({ name: "Dos", temp: 7, normal: 10, normalsId: "BB" });
  });

  it("no da cifra con pocos días ni sin normales", () => {
    expect(snapshot.places[2]).toMatchObject({ name: "Tres", temp: null, normal: null });
    const without = buildTemperature(places, { A: FLAT }, rows, "2026-12-14");
    expect(without.places[1].temp).toBeNull();
  });
});

describe("findProblem", () => {
  const good = { from: "2026-12-08", to: "2026-12-14", places: [{ name: "Uno", temp: 12, normal: 10 }, { name: "Dos", temp: 7, normal: 10 }] };

  it("acepta una semana razonable", () => {
    expect(findProblem(good, null, "2026-12-18")).toBeNull();
  });

  it("rechaza semanas con pocos datos, cifras inverosímiles, viejas o anteriores a la publicada", () => {
    expect(findProblem({ ...good, places: [...good.places, { name: "Tres", temp: null, normal: null }] })).toMatch(/solo hay dato en 2 de 3/);
    expect(findProblem({ ...good, places: [{ name: "Uno", temp: 45, normal: 10 }] })).toMatch(/inverosímiles/);
    expect(findProblem({ ...good, places: [{ name: "Uno", temp: 30, normal: 10 }] })).toMatch(/inverosímiles/);
    expect(findProblem(good, null, "2027-01-20")).toMatch(/tres semanas/);
    expect(findProblem(good, { to: "2026-12-15" })).toMatch(/anterior/);
  });
});

describe("serialize", () => {
  it("escribe un lugar por línea y lo vuelve a leer igual", () => {
    const snapshot = buildTemperature(places, { A: FLAT, BB: FLAT, C: FLAT }, rows, "2026-12-14");
    const text = serialize(snapshot);
    expect(text.split("\n").filter((line) => line.startsWith('    {"name"'))).toHaveLength(3);
    expect(JSON.parse(text)).toEqual(JSON.parse(JSON.stringify(snapshot)));
  });
});

describe("PLACES", () => {
  it("tiene las 52 capitales de provincia, cada una una vez, y las islas sin capital", () => {
    const codes = PLACES.map((p) => p.code).filter(Boolean);
    expect(new Set(codes).size).toBe(52);
    expect(codes).toEqual(Array.from({ length: 52 }, (_, i) => String(i + 1).padStart(2, "0")));
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(PLACES.length);
    expect(PLACES.filter((p) => !p.code).map((p) => p.basin)).toEqual(["Lanzarote", "Fuerteventura", "La Gomera", "La Palma", "El Hierro"]);
  });

  it("pone cada lugar en una cuenca del boletín o en la ficha de una isla, Ceuta o Melilla", () => {
    const reservoirs = JSON.parse(readFileSync("public/data/embalses.json", "utf8")).reservoirs;
    const basins = new Set(reservoirs.map((r) => r.basin));
    const islands = ["Lanzarote", "Fuerteventura", "Gran Canaria", "Tenerife", "La Gomera", "La Palma", "El Hierro", "Islas Baleares", "Ceuta", "Melilla"];
    for (const p of PLACES) expect(basins.has(p.basin) || islands.includes(p.basin), p.name).toBe(true);
    // Todas las cuencas tienen al menos una capital.
    for (const basin of basins) expect(PLACES.some((p) => p.basin === basin), basin).toBe(true);
  });

  it("tiene las normales de todos los lugares en el fichero publicado", () => {
    const published = JSON.parse(readFileSync("public/data/temperatura.json", "utf8"));
    for (const p of PLACES) expect(published.normals[normalsIdOf(p)], p.name).toHaveLength(12);
    expect(published.places.map((p) => p.name)).toEqual(PLACES.map((p) => p.name));
  });
});
