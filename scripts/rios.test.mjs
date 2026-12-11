import { describe, expect, it } from "vitest";
import { buildRivers, findProblem, median, placeName, serialize } from "./rios.mjs";

const DATE = "2026-12-08";
const station = (id, flow, river = "Ebro") => ({ id, name: `${river} en Lugar ${id}`, river: ` ${river} `, zone: " Ebro ", flow, lon: -0.88123456, lat: 41.65 });
/** Seis años de la misma semana: lo normal no lo cambia la crecida de 2025. */
const history = [1, 2].flatMap((id) => [
  ...[2020, 2021, 2022, 2023, 2024].map((year, i) => ({ id, date: `${year}-12-08`, flow: 10 + i })),
  { id, date: "2025-12-09", flow: 900 },
  // Un hueco en el histórico no cuenta.
  { id, date: "2019-12-10", flow: null },
  // Estas semanas tampoco.
  { id, date: "2026-12-01", flow: 5000 },
]);

describe("placeName", () => {
  it("no repite el río", () => {
    expect(placeName("Arga en Funes", "Arga")).toBe("Funes");
    expect(placeName("Anllons en Ponteceso", "Anllóns")).toBe("Ponteceso");
    expect(placeName("Torrejón-Tajo", "Tajo")).toBe("Torrejón");
    expect(placeName("Najerilla-Torremontalbo", "Najerilla")).toBe("Torremontalbo");
    expect(placeName("Gerona (Ter)", "Ter")).toBe("Gerona");
    expect(placeName("Arba en Tauste", "Arba de Luesia")).toBe("Tauste");
    expect(placeName("Ebro en Miranda de Ebro", "Ebro")).toBe("Miranda de Ebro");
  });

  it("deja el resto como está", () => {
    expect(placeName("Emb. de Los Peares", "Miño")).toBe("Embalse de Los Peares");
    expect(placeName("Valladolid", "Pisuerga")).toBe("Valladolid");
    expect(placeName("Cíjara (Entrada)", "Guadiana")).toBe("Cíjara (Entrada)");
  });
});

describe("median", () => {
  it("toma el valor del medio", () => {
    expect(median([3, 1, 900])).toBe(3);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
});

describe("buildRivers", () => {
  const snapshot = buildRivers([station(2, null), station(1, 30.123)], history, DATE);

  it("compara con lo normal de los años anteriores", () => {
    expect(snapshot.stations[0]).toEqual({ id: 1, river: "Ebro", place: "Lugar 1", zone: "Ebro", lon: -0.8812, lat: 41.65, flow: 30.12, normal: 12.5 });
    expect(snapshot.since).toBe(2020);
  });

  it("guarda las estaciones sin dato", () => {
    expect(snapshot.stations[1]).toMatchObject({ id: 2, flow: null, normal: 12.5 });
  });

  it("no da lo normal con pocos años", () => {
    const short = buildRivers([station(1, 4)], history.filter((r) => r.date >= "2022"), DATE);
    expect(short.stations[0].normal).toBeNull();
  });
});

describe("findProblem", () => {
  const stations = Array.from({ length: 124 }, (_, i) => ({ id: i, river: "Tajo", place: `E${i}`, flow: i < 4 ? null : 20, normal: 15, lon: -4, lat: 40 }));
  const ok = { date: DATE, since: 2001, stations };
  const change = (n, values) => ({ ...ok, stations: stations.map((s, i) => (i < n ? { ...s, ...values } : s)) });

  it("acepta un boletín normal, con algunas estaciones sin dato", () => {
    expect(findProblem(ok, { date: "2026-12-01" })).toBeNull();
  });

  it("rechaza boletines incompletos o raros", () => {
    expect(findProblem({ ...ok, stations: stations.slice(0, 80) })).toMatch(/80 estaciones/);
    expect(findProblem(change(40, { flow: null }))).toMatch(/84 estaciones dan dato/);
    expect(findProblem({ ...ok, stations: stations.map((s, i) => (i === 7 ? { ...s, flow: -1 } : s)) })).toMatch(/Tajo en E7/);
    expect(findProblem({ ...ok, stations: stations.map((s, i) => (i === 8 ? { ...s, lat: 0 } : s)) })).toMatch(/E8/);
    expect(findProblem(change(20, { normal: null }))).toMatch(/lo normal de 16/);
    expect(findProblem({ ...ok, stations: [...stations.slice(1), stations[5]] })).toMatch(/repetidas/);
    expect(findProblem(ok, { date: "2026-12-15" })).toMatch(/anterior/);
  });
});

describe("serialize", () => {
  it("es JSON válido, con una estación por línea", () => {
    const text = serialize(buildRivers([station(1, 4)], history, DATE));
    expect(JSON.parse(text).stations).toHaveLength(1);
    expect(text.split("\n")).toHaveLength(8);
  });
});
