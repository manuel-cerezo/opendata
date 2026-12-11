import { describe, expect, it } from "vitest";
import { buildRain, findProblem, serialize, stationName, weekWindow } from "./lluvia.mjs";

const DATE = "2026-12-08";
const station = (id, rain, lon = -3.7) => ({ id, name: `Estación ${id} (A)`, zone: " Tajo ", rain, lon, lat: 40.41234567 });
/** Seis años de la misma semana con 10 mm, salvo el último, con 40. */
const history = [1, 2].flatMap((id) => [
  ...[2020, 2021, 2022, 2023, 2024].map((year) => ({ id, date: `${year}-12-08`, rain: 10 })),
  { id, date: "2025-12-09", rain: 40 },
  // Este otoño no cuenta.
  { id, date: "2026-12-01", rain: 500 },
]);

describe("stationName", () => {
  it("dice qué es la (A) y no la repite", () => {
    expect(stationName("Madrid (A)")).toBe("Madrid (aeropuerto)");
    expect(stationName("Bilbao (A) - Bilbo (A)")).toBe("Bilbao - Bilbo (aeropuerto)");
    expect(stationName("Cádiz Obs.")).toBe("Cádiz (observatorio)");
    expect(stationName("Madrid Retiro")).toBe("Madrid Retiro");
  });
});

describe("weekWindow", () => {
  it("toma la semana y sus vecinas, también a fin de año", () => {
    expect(weekWindow(49)).toEqual([48, 49, 50]);
    expect(weekWindow(1)).toEqual([1, 2, 52, 53]);
    expect(weekWindow(52)).toEqual([1, 51, 52, 53]);
    expect(weekWindow(53)).toEqual([1, 52, 53]);
  });
});

describe("buildRain", () => {
  const snapshot = buildRain([station(2, 3), station(1, 44)], history, DATE);

  it("compara con la media de los años anteriores", () => {
    expect(snapshot.stations[0]).toEqual({ id: 1, name: "Estación 1 (aeropuerto)", zone: "Tajo", lon: -3.7, lat: 40.4123, rain: 44, normal: 15 });
    expect(snapshot.since).toBe(2020);
  });

  it("no da media con pocos años", () => {
    const short = buildRain([station(1, 4)], history.filter((r) => r.date >= "2022"), DATE);
    expect(short.stations[0].normal).toBeNull();
  });
});

describe("findProblem", () => {
  const stations = Array.from({ length: 65 }, (_, i) => ({ id: i, name: `E${i}`, rain: 2, normal: 5, lon: i === 0 ? -15.4 : -3, lat: 40 }));
  const ok = { date: DATE, since: 1995, stations };

  it("acepta un boletín normal", () => {
    expect(findProblem(ok, { date: "2026-12-01" })).toBeNull();
  });

  it("rechaza boletines incompletos o raros", () => {
    expect(findProblem({ ...ok, stations: stations.slice(0, 40) })).toMatch(/40 estaciones/);
    expect(findProblem({ ...ok, stations: stations.map((s, i) => (i === 3 ? { ...s, rain: -1 } : s)) })).toMatch(/E3/);
    expect(findProblem({ ...ok, stations: stations.map((s, i) => (i < 10 ? { ...s, normal: null } : s)) })).toMatch(/medias/);
    expect(findProblem({ ...ok, stations: stations.slice(1) })).toMatch(/Canarias/);
    expect(findProblem(ok, { date: "2026-12-15" })).toMatch(/anterior/);
  });
});

describe("serialize", () => {
  it("es JSON válido, con una estación por línea", () => {
    const text = serialize(buildRain([station(1, 44)], history, DATE));
    expect(JSON.parse(text).stations).toHaveLength(1);
    expect(text.split("\n")).toHaveLength(8);
  });
});
