import { describe, expect, it } from "vitest";
import {
  addDays,
  buildHydro,
  chunks,
  findProblem,
  lastMonths,
  lastWeek,
  neededRange,
  parseDays,
  serialize,
} from "./hidraulica.mjs";

const TODAY = "2026-12-11"; // viernes

/** Todos los días desde `from` hasta la víspera de hoy: 2 GWh de agua de 20 en total; en 2026, 3. */
function makeDays(from = "2015-12-01", to = "2026-12-10") {
  const days = new Map();
  for (let date = from; date <= to; date = addDays(date, 1)) {
    days.set(date, { hydro: date >= "2026-01-01" ? 3000 : 2000, total: 20_000 });
  }
  return days;
}

describe("fechas", () => {
  it("toma la última semana completa, de lunes a domingo", () => {
    expect(lastWeek(TODAY)).toEqual({ start: "2026-11-30", end: "2026-12-06" });
    // Un lunes, la semana de ayer ya está completa.
    expect(lastWeek("2026-12-07")).toEqual({ start: "2026-11-30", end: "2026-12-06" });
    expect(lastWeek("2026-12-06")).toEqual({ start: "2026-11-23", end: "2026-11-29" });
  });

  it("toma los doce últimos meses completos, también a fin de año", () => {
    expect(lastMonths(TODAY)).toEqual([
      "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05",
      "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11",
    ]);
    expect(lastMonths("2026-01-05", 2)).toEqual(["2025-11", "2025-12"]);
  });

  it("pide desde diez años antes del primer mes, en tramos que caben en REData", () => {
    expect(neededRange(TODAY)).toEqual({ from: "2015-12-01", to: "2026-12-10" });
    const parts = chunks("2015-12-01", "2026-12-10");
    expect(parts[0]).toEqual({ start: "2015-12-01", end: "2016-11-29" });
    expect(parts.at(-1).end).toBe("2026-12-10");
    for (let i = 1; i < parts.length; i++) expect(parts[i].start).toBe(addDays(parts[i - 1].end, 1));
  });
});

describe("parseDays", () => {
  it("lee la hidráulica y el total, por día en hora peninsular", () => {
    const item = (title, values) => ({ attributes: { title, "last-update": "2026-12-08T20:42:28.000+01:00", values } });
    const { updated, days } = parseDays({
      included: [
        item("Hidráulica", [{ value: 31530.5, datetime: "2026-11-01T00:00:00.000+01:00" }]),
        item("Nuclear", [{ value: 1, datetime: "2026-11-01T00:00:00.000+01:00" }]),
        item("Generación total", [{ value: 690000, datetime: "2026-11-01T00:00:00.000+01:00" }]),
      ],
    });
    expect(updated).toBe("2026-12-08");
    expect(days.get("2026-11-01")).toEqual({ hydro: 31530.5, total: 690000 });
  });
});

describe("buildHydro", () => {
  const snapshot = buildHydro(makeDays(), TODAY, "2026-12-08");

  it("suma la semana y la compara con el año pasado y con lo normal", () => {
    expect(snapshot.week).toEqual({ start: "2026-11-30", end: "2026-12-06", energy: 21, share: 15, lastYear: 14, normal: 14 });
  });

  it("da cada mes con su peso en el total y lo normal", () => {
    expect(snapshot.months).toHaveLength(12);
    expect(snapshot.months[2]).toEqual({ month: "2026-02", energy: 84, share: 15, lastYear: 56, normal: 56.6 });
  });

  it("deja sin cifra lo que tiene días sin dato", () => {
    const days = makeDays();
    days.delete("2026-12-01");
    days.delete("2026-11-15");
    const partial = buildHydro(days, TODAY, "2026-12-08");
    expect(partial.week.energy).toBeNull();
    expect(partial.months.at(-1).energy).toBeNull();
  });

  it("no da media con pocos años", () => {
    const short = buildHydro(makeDays("2022-01-01"), TODAY, "2026-12-08");
    expect(short.week.normal).toBeNull();
    expect(short.week.lastYear).toBe(14);
  });
});

describe("findProblem", () => {
  // Cifras reales a escala: unos 500 GWh a la semana y 2.500 al mes.
  const real = (snapshot) => ({
    ...snapshot,
    week: { ...snapshot.week, energy: 500, normal: 600 },
    months: snapshot.months.map((m) => ({ ...m, energy: 2500, normal: 2400 })),
  });
  const good = real(buildHydro(makeDays(), TODAY, "2026-12-08"));

  it("acepta un dato completo y verosímil", () => {
    expect(findProblem(good, null)).toBeNull();
    expect(findProblem(good, good)).toBeNull();
  });

  it("rechaza semanas o meses incompletos", () => {
    expect(findProblem({ ...good, week: { ...good.week, energy: null } }, null)).toMatch(/faltan días/);
    const months = good.months.map((m, i) => (i === 3 ? { ...m, energy: null } : m));
    expect(findProblem({ ...good, months }, null)).toMatch(/2026-03/);
    expect(findProblem({ ...good, months: good.months.slice(1) }, null)).toMatch(/11 meses/);
  });

  it("rechaza cifras inverosímiles", () => {
    expect(findProblem({ ...good, week: { ...good.week, energy: 9000 } }, null)).toMatch(/9000 GWh/);
    expect(findProblem({ ...good, week: { ...good.week, share: 95 } }, null)).toMatch(/GWh/);
    const months = good.months.map((m, i) => (i === 0 ? { ...m, energy: 20 } : m));
    expect(findProblem({ ...good, months }, null)).toMatch(/cifras raras en 2025-12/);
  });

  it("rechaza lo que no tiene con qué compararse, no tiene fecha o es anterior", () => {
    expect(findProblem({ ...good, week: { ...good.week, normal: null } }, null)).toMatch(/comparar/);
    expect(findProblem({ ...good, updated: null }, null)).toMatch(/actualizaron/);
    const later = { ...good, week: { ...good.week, end: "2026-12-13" } };
    expect(findProblem(good, later)).toMatch(/anterior/);
  });
});

describe("serialize", () => {
  it("escribe un mes por línea y se puede volver a leer", () => {
    const snapshot = buildHydro(makeDays(), TODAY, "2026-12-08");
    const text = serialize(snapshot);
    expect(JSON.parse(text)).toEqual(snapshot);
    expect(text.split("\n")).toHaveLength(snapshot.months.length + 8);
  });
});
