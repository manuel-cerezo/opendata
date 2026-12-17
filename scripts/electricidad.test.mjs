import { describe, expect, it } from "vitest";
import {
  SOURCES,
  WEEKS,
  YEARS,
  buildElectricity,
  findProblem,
  lastWeeks,
  mergeDays,
  neededRanges,
  parseDays,
  serialize,
  sourceOf,
  sumWeek,
} from "./electricidad.mjs";
import { addDays } from "./hidraulica.mjs";

const TODAY = "2026-12-17"; // jueves

/** Un día de 800 GWh: 400 renovables (eólica, solar…) y 400 no; consumo, 700. En 2026, más eólica. */
function day(date) {
  const wind = date >= "2026-01-01" ? 300_000 : 200_000;
  return {
    eolica: wind,
    solar: 100_000,
    hidraulica: 200_000 - wind + 100_000,
    otrasRenovables: 0,
    nuclear: 150_000,
    cicloCombinado: 150_000,
    cogeneracion: 50_000,
    otrasNoRenovables: 50_000,
    total: 800_000,
    demand: 700_000,
  };
}

function makeDays(from = "2019-01-01", to = "2026-12-16") {
  const days = new Map();
  for (let date = from; date <= to; date = addDays(date, 1)) days.set(date, day(date));
  return days;
}

describe("fechas", () => {
  it("toma las 52 últimas semanas completas, de lunes a domingo", () => {
    const weeks = lastWeeks(TODAY);
    expect(weeks).toHaveLength(WEEKS);
    expect(weeks.at(-1)).toEqual({ start: "2026-12-07", end: "2026-12-13" });
    expect(weeks[0]).toEqual({ start: "2025-12-15", end: "2025-12-21" });
  });

  it("pide un tramo seguido con el año anterior y sueltas las semanas de lo normal", () => {
    const { from, to, pastWeeks } = neededRanges(TODAY);
    expect(from).toBe("2024-12-16");
    expect(to).toBe("2026-12-13");
    expect(pastWeeks).toHaveLength(YEARS - 1);
    expect(pastWeeks[0]).toEqual({ start: "2024-12-09", end: "2024-12-15" });
    // Siempre del lunes al domingo.
    for (const w of pastWeeks) expect(new Date(`${w.start}T00:00:00Z`).getUTCDay()).toBe(1);
  });
});

describe("parseDays", () => {
  const item = (title, type, values) => ({
    attributes: { title, type, "last-update": "2026-12-16T08:42:49.000+01:00", values },
  });
  const at = (value) => [{ value, datetime: "2026-12-08T00:00:00.000+01:00" }];

  it("agrupa las tecnologías en fuentes y lee el total, por día en hora peninsular", () => {
    const { updated, days } = parseDays({
      included: [
        item("Eólica", "Renovable", at(100)),
        item("Hidroeólica", "Renovable", at(1)),
        item("Solar fotovoltaica", "Renovable", at(50)),
        item("Solar térmica", "Renovable", at(5)),
        item("Biocombustibles", "Renovable", at(3)),
        item("Carbón", "No-Renovable", at(7)),
        item("Turbinación bombeo", "No-Renovable", at(2)),
        item("Generación total", "total", at(168)),
      ],
    });
    expect(updated).toBe("2026-12-16");
    expect(days.get("2026-12-08")).toEqual({
      eolica: 101,
      solar: 55,
      otrasRenovables: 3,
      otrasNoRenovables: 9,
      total: 168,
    });
  });

  it("lee la demanda y la junta con la generación del mismo día", () => {
    const gen = parseDays({ included: [item("Generación total", "total", at(168))] });
    const demand = parseDays({ included: [item("Demanda", "Demanda", at(150))] });
    const days = mergeDays(gen.days, demand.days);
    expect(days.get("2026-12-08")).toEqual({ total: 168, demand: 150 });
  });

  it("no se rompe con una respuesta vacía", () => {
    expect(parseDays({}).days.size).toBe(0);
  });

  it("manda a «otras» las tecnologías que no conoce", () => {
    expect(sourceOf("Nueva", "Renovable")).toBe("otrasRenovables");
    expect(sourceOf("Nueva", "No-Renovable")).toBe("otrasNoRenovables");
    expect(sourceOf("Ciclo combinado", "No-Renovable")).toBe("cicloCombinado");
  });
});

describe("sumWeek", () => {
  it("suma la semana en GWh, con el porcentaje renovable", () => {
    const week = sumWeek(makeDays(), "2026-12-07", "2026-12-13");
    expect(week.total).toBe(5600);
    expect(week.demand).toBe(4900);
    expect(week.renewable).toBe(50);
    expect(week.mix.eolica).toBe(2100);
  });

  it("cuenta cero una fuente pequeña que no trae el día, pero no un día sin total", () => {
    const days = makeDays();
    const { solar, ...rest } = days.get("2026-12-08");
    days.set("2026-12-08", rest);
    expect(sumWeek(days, "2026-12-07", "2026-12-13").mix.solar).toBe(600);
    days.delete("2026-12-09");
    expect(sumWeek(days, "2026-12-07", "2026-12-13")).toBeNull();
  });
});

describe("buildElectricity", () => {
  it("da las 52 semanas, lo de hace un año y lo normal de la última", () => {
    const snapshot = buildElectricity(makeDays(), TODAY, "2026-12-16");
    expect(snapshot.years).toBe(YEARS);
    expect(snapshot.weeks).toHaveLength(WEEKS);
    const last = snapshot.weeks.at(-1);
    expect(last).toMatchObject({ start: "2026-12-07", end: "2026-12-13", total: 5600, demand: 4900, renewable: 50 });
    expect(last.mix).toEqual({
      eolica: 2100,
      solar: 700,
      hidraulica: 0,
      otrasRenovables: 0,
      nuclear: 1050,
      cicloCombinado: 1050,
      cogeneracion: 350,
      otrasNoRenovables: 350,
    });
    expect(last.lastYear).toEqual({ demand: 4900, renewable: 50 });
    expect(snapshot.lastYear.mix.eolica).toBe(1400);
    expect(snapshot.normal.mix.eolica).toBe(1400);
    expect(snapshot.normal.demand).toBe(4900);
    expect(findProblem(snapshot, null)).toBeNull();
  });

  it("deja sin lo normal la última semana si faltan años", () => {
    const snapshot = buildElectricity(makeDays("2024-06-01"), TODAY, "2026-12-16");
    expect(snapshot.normal).toBeNull();
    expect(findProblem(snapshot, null)).toMatch(/no hay con qué comparar/);
  });
});

describe("findProblem", () => {
  const good = () => buildElectricity(makeDays(), TODAY, "2026-12-16");

  it("no publica sin fecha de actualización ni con semanas a medias", () => {
    expect(findProblem({ ...good(), updated: null }, null)).toMatch(/cuándo/);
    const days = makeDays();
    days.delete("2026-12-10");
    expect(findProblem(buildElectricity(days, TODAY, "2026-12-16"), null)).toMatch(/faltan días de las semanas del 2026-12-07/);
  });

  it("no publica cifras inverosímiles ni fuentes que no suman el total", () => {
    const odd = good();
    odd.weeks[3] = { ...odd.weeks[3], total: 50 };
    expect(findProblem(odd, null)).toMatch(/cifras raras/);
    const unbalanced = good();
    unbalanced.weeks[5] = { ...unbalanced.weeks[5], mix: { ...unbalanced.weeks[5].mix, nuclear: 3000 } };
    expect(findProblem(unbalanced, null)).toMatch(/no suman/);
  });

  it("no vuelve atrás", () => {
    const published = good();
    const older = buildElectricity(makeDays(), "2026-12-10", "2026-12-16");
    expect(findProblem(older, published)).toMatch(/anterior/);
  });
});

describe("serialize", () => {
  it("escribe una semana por línea y se lee igual", () => {
    const snapshot = good();
    const text = serialize(snapshot);
    expect(JSON.parse(text)).toEqual(snapshot);
    expect(text.split("\n").filter((line) => line.startsWith('    {"start"'))).toHaveLength(WEEKS);
  });

  function good() {
    return buildElectricity(makeDays(), TODAY, "2026-12-16");
  }
});

it("las fuentes van primero las renovables", () => {
  const firstFossil = SOURCES.findIndex((s) => !s.renewable);
  expect(SOURCES.slice(firstFossil).every((s) => !s.renewable)).toBe(true);
});
