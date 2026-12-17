import { describe, expect, it } from "vitest";
import { cleanStations } from "./duplicados.mjs";
import { aggregate, buildRainYear, findProblem, hydroYear, missingWeeks, serialize, sumRainRows } from "./lluvia-acumulada.mjs";

const PAST = [2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
const LAST = 3;

/** Semanas 1 a 3 de cada año, publicadas para todas las estaciones. */
const allWeeks = (years = [...PAST, 2026]) =>
  years.flatMap((year) => [1, 2, 3].map((week) => ({ year, week, date: `${year}-10-${String(week * 7).padStart(2, "0")}` })));

/** Una estación con 100 l/m² cada año pasado (salvo el último, 220) y `rain` este. */
const station = (id, rain, { zone = "Tajo", count = LAST } = {}) => [
  ...PAST.map((year) => ({ id, name: `Estación ${id} (A)`, zone, year, rain: year === 2025 ? 220 : 100, count: LAST })),
  { id, name: `Estación ${id} (A)`, zone: ` ${zone} `, year: 2026, rain, count },
];

describe("hydroYear", () => {
  it("toma el año en que empieza", () => {
    expect(hydroYear("2026 - 2027")).toBe(2026);
  });
});

describe("missingWeeks", () => {
  it("dice qué semanas faltan, salvo la 14, que no tienen todos los años", () => {
    expect(missingWeeks(new Set([1, 3]), 3)).toEqual([2]);
    expect(missingWeeks(new Set([...Array(13).keys()].map((i) => i + 1).concat(15)), 15)).toEqual([]);
  });
});

describe("buildRainYear", () => {
  it("suma lo de este año y lo compara con la media de los anteriores", () => {
    const snapshot = buildRainYear(allWeeks(), [...station(1, 80), ...station(2, 60)]);
    expect(snapshot).toMatchObject({ date: "2026-10-21", start: "2026-10-01", weeks: 3, missing: [], since: 2014 });
    // (11 × 100 + 220) / 12 = 110
    expect(snapshot.stations[0]).toEqual({ id: 1, name: "Estación 1 (aeropuerto)", zone: "Tajo", rain: 80, normal: 110, years: 12 });
    expect(snapshot.peninsula).toEqual({ rain: 70, normal: 110, stations: 2, of: 2 });
    expect(snapshot.zones).toEqual([{ zone: "Tajo", rain: 70, normal: 110, stations: 2, of: 2 }]);
  });

  it("no da cifra a una estación a la que le falta una semana", () => {
    const snapshot = buildRainYear(allWeeks(), [...station(1, 80), ...station(2, 40, { count: 2 })]);
    expect(snapshot.stations[1].rain).toBeNull();
    // La media de la península no la cuenta en ninguna de las dos cifras.
    expect(snapshot.peninsula).toEqual({ rain: 80, normal: 110, stations: 1, of: 2 });
  });

  it("no usa como referencia los años a los que les falta una semana entera", () => {
    const weeks = allWeeks().filter((w) => !(w.year === 2025 && w.week === 2));
    const snapshot = buildRainYear(weeks, station(1, 80));
    expect(snapshot.stations[0]).toMatchObject({ normal: 100, years: 11 });
  });

  it("avisa si a este año le falta una semana entera", () => {
    const weeks = allWeeks().filter((w) => !(w.year === 2026 && w.week === 2));
    const snapshot = buildRainYear(weeks, station(1, 80));
    expect(snapshot.missing).toEqual([2]);
    expect(snapshot.stations[0].rain).toBeNull();
  });

  it("sin bastantes años no hay media", () => {
    const rows = station(1, 80).filter((r) => r.year >= 2018);
    expect(buildRainYear(allWeeks(), rows).stations[0]).toMatchObject({ normal: null, years: 8 });
  });

  it("mira solo las semanas de este año y deja fuera las islas de la península", () => {
    const weeks = [...allWeeks(), { year: 2025, week: 4, date: "2025-10-28" }];
    const rows = [...station(1, 80), ...station(2, 10, { zone: "Islas Canarias" })];
    const snapshot = buildRainYear(weeks, rows);
    expect(snapshot.weeks).toBe(3);
    expect(snapshot.peninsula).toMatchObject({ rain: 80, of: 1 });
    expect(snapshot.zones.map((z) => z.zone)).toEqual(["Islas Canarias", "Tajo"]);
  });

  it("junta las filas de una estación que cambió de nombre", () => {
    const rows = station(1, 50);
    rows.push({ id: 1, name: "Nuevo", zone: "Tajo", year: 2026, rain: 30, count: 0 });
    rows.at(-2).count = LAST;
    expect(buildRainYear(allWeeks(), rows).stations[0]).toMatchObject({ rain: 80 });
  });

  it("cuenta las que dejaron de dar dato este año", () => {
    const rows = [...station(1, 80), ...station(2, 1).filter((r) => r.year < 2026)];
    const snapshot = buildRainYear(allWeeks(), rows);
    expect(snapshot.stations.map((s) => s.rain)).toEqual([80, null]);
  });
});

describe("aggregate", () => {
  it("no da cifra si falta más de la mitad", () => {
    const s = (rain) => ({ rain, normal: 100 });
    expect(aggregate([s(10), s(null), s(null)])).toEqual({ rain: null, normal: null, stations: 1, of: 3 });
    expect(aggregate([s(10), s(null)])).toMatchObject({ rain: 10, normal: 100 });
  });
});

describe("findProblem", () => {
  const canaryWeeks = allWeeks();
  const many = (rain = 80) =>
    Array.from({ length: 60 }, (_, i) => station(i + 1, rain, { zone: i === 0 ? "Islas Canarias" : "Tajo" })).flat();

  it("acepta un año normal", () => {
    expect(findProblem(buildRainYear(canaryWeeks, many()), null)).toBeNull();
  });

  it("rechaza si faltan estaciones, datos o semanas", () => {
    expect(findProblem(buildRainYear(canaryWeeks, station(1, 80)), null)).toMatch(/estaciones/);
    const incomplete = many().map((r) => (r.year === 2026 && r.id > 50 ? { ...r, count: 1 } : r));
    expect(findProblem(buildRainYear(canaryWeeks, incomplete), null)).toMatch(/todos los datos/);
    const gap = canaryWeeks.filter((w) => !(w.year === 2026 && w.week === 1));
    expect(findProblem(buildRainYear(gap, many()), null)).toMatch(/semanas 1/);
  });

  it("rechaza valores imposibles y datos más viejos que los publicados", () => {
    expect(findProblem(buildRainYear(canaryWeeks, many(-5)), null)).toMatch(/no válidos/);
    expect(findProblem(buildRainYear(canaryWeeks, many()), { date: "2026-12-01" })).toMatch(/anterior/);
  });
});

describe("serialize", () => {
  it("escribe JSON válido, una estación por línea", () => {
    const snapshot = buildRainYear(allWeeks(), [...station(1, 80), ...station(2, 60)]);
    const text = serialize(snapshot);
    expect(JSON.parse(text)).toEqual({
      date: snapshot.date,
      start: snapshot.start,
      weeks: snapshot.weeks,
      since: snapshot.since,
      peninsula: snapshot.peninsula,
      zones: snapshot.zones,
      stations: snapshot.stations,
    });
    expect(text.split("\n").filter((l) => l.startsWith('    {"id"'))).toHaveLength(2);
  });
});

describe("sumRainRows", () => {
  it("suma como ArcGIS: sin contar los nulos", () => {
    const rows = [
      { id: 1, name: "A", zone: "Tajo", year: 2026, rain: 5 },
      { id: 1, name: "A", zone: "Tajo", year: 2026, rain: null },
      { id: 1, name: "A", zone: "Tajo", year: 2026, rain: 2.5 },
      { id: 2, name: "B", zone: "Tajo", year: 2026, rain: null },
    ];
    expect(sumRainRows(rows)).toEqual([
      { id: 1, name: "A", zone: "Tajo", year: 2026, rain: 7.5, count: 2 },
      { id: 2, name: "B", zone: "Tajo", year: 2026, rain: null, count: 0 },
    ]);
  });

  it("no dobla la lluvia de una semana que el Ministerio carga dos veces", () => {
    // Las filas semanales de Pluviometros_Total: 10 l/m² por semana, y la semana 3 de
    // este año cargada otra vez.
    let order = 0;
    const rows = [...PAST, 2026].flatMap((year) =>
      [1, 2, 3].flatMap((week) =>
        [1, 2].map((id) => ({ id, name: `Estación ${id}`, zone: "Tajo", year, date: `${year}-10-${week * 7}`, order: ++order, rain: 10 })),
      ),
    );
    const copy = rows.filter((r) => r.date === "2026-10-21").map((r) => ({ ...r, order: ++order }));
    const loaded = [...rows, ...copy];

    // Lo que hace actualizar-lluvia-acumulada.mjs: el servidor suma las semanas sin
    // copias y las de las fechas repetidas se suman aquí, con una fila por estación.
    const repeated = ["2026-10-21"];
    const totals = [
      ...sumRainRows(loaded.filter((r) => !repeated.includes(r.date))),
      ...sumRainRows(cleanStations("Pluviometros_Total", loaded.filter((r) => repeated.includes(r.date)), ["rain"], () => {})),
    ];
    const snapshot = buildRainYear(allWeeks(), totals);
    expect(snapshot.stations.map((s) => [s.id, s.rain, s.normal])).toEqual([
      [1, 30, 30],
      [2, 30, 30],
    ]);
    // Sumando todas las filas, la semana repetida contaría dos veces y la estación no
    // tendría dato (le salen 4 semanas de 3).
    expect(buildRainYear(allWeeks(), sumRainRows(loaded)).stations[0].rain).toBeNull();
  });
});
