import { describe, expect, it } from "vitest";
import { buildRivers, damName, distanceKm, findDam, findProblem, median, placeName, serialize } from "./rios.mjs";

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

describe("distanceKm", () => {
  it("mide en kilómetros", () => {
    // Un grado de latitud son unos 111 km.
    expect(distanceKm({ lon: -4, lat: 40 }, { lon: -4, lat: 41 })).toBeCloseTo(111.2, 0);
  });
});

describe("damName", () => {
  it("pone el artículo delante y quita las mayúsculas", () => {
    expect(damName("PEARES, LOS")).toBe("Los Peares");
    expect(damName("GABRIEL Y GALAN")).toBe("Gabriel y Galan");
    expect(damName("SAUCELLE")).toBe("Saucelle");
  });
});

describe("findDam", () => {
  // Cedillo y su presa, en el Tajo; una balsa al lado; y Saucelle, 2,3 km aguas arriba de su estación.
  const dams = [
    { name: "CEDILLO", river: "RÍO TAJO", capacity: 260, lon: -7.5398, lat: 39.6551 },
    { name: "BALSA", river: "", capacity: 0.1, lon: -4.7324, lat: 41.6612 },
    { name: "SAUCELLE", river: "RÍO DUERO", capacity: 181.5, lon: -6.804, lat: 41.0471 },
    { name: "SAN ANTON", river: "RIO ENDARA", capacity: 5.1, lon: -1.7, lat: 43.3 },
  ];
  const at = (name, river, lon, lat) => findDam({ name, river, lon, lat }, dams);

  it("encuentra la presa que tiene justo encima", () => {
    expect(at("Cedillo", "Tajo", -7.54, 39.657)).toMatchObject({ name: "CEDILLO" });
    // El inventario llama al río de otra forma, pero la estación está en la presa.
    expect(at("Cedillo", "Tejo", -7.54, 39.657)).toMatchObject({ name: "CEDILLO" });
    expect(at("Saucelle", "Duero", -6.8207, 41.031)).toMatchObject({ name: "SAUCELLE" });
  });

  it("no cuenta las balsas, otros ríos ni lo que entra en el embalse", () => {
    expect(at("Valladolid", "Pisuerga", -4.7324, 41.6612)).toBeNull();
    expect(at("Endarlaza", "Bidasoa", -1.7, 43.336)).toBeNull();
    expect(at("Saucelle", "Tormes", -6.8207, 41.031)).toBeNull();
    expect(at("Cíjara (Entrada)", "Tajo", -7.54, 39.656)).toBeNull();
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
    expect(snapshot.stations[0]).toEqual({ id: 1, river: "Ebro", place: "Lugar 1", zone: "Ebro", lon: -0.8812, lat: 41.65, flow: 30.12, normal: 12.5, dam: null });
    expect(snapshot.since).toBe(2020);
  });

  it("guarda las estaciones sin dato", () => {
    expect(snapshot.stations[1]).toMatchObject({ id: 2, flow: null, normal: 12.5 });
  });

  it("dice qué estaciones están bajo una presa, con el nombre de la presa", () => {
    const dams = [
      { name: "PEARES, LOS", river: "RÍO MIÑO", capacity: 182, lon: -7.726, lat: 41.65 },
      { name: "MEQUINENZA", river: "RÍO EBRO", capacity: 1534, lon: -0.8, lat: 41.65 },
    ];
    const rows = [
      { ...station(1, 30), name: "Emb. de Los Peares", river: "Miño", lon: -7.727 },
      { ...station(3, 30), name: "Ricobayo (salida embalse)", river: "Esla", lon: -7.727 },
      // A 3,4 km en el mismo río: el nombre, del inventario.
      { ...station(4, 30), lon: -0.84 },
      // Bárcena, corregida a mano.
      { ...station(120, 30), river: "Sil", lon: -6 },
      station(5, 30),
    ];
    const dams1 = buildRivers(rows, history, DATE, dams).stations.map((s) => s.dam);
    expect(dams1).toEqual(["Los Peares", "Ricobayo", "Mequinenza", null, "Bárcena"]);
  });

  it("no da lo normal con pocos años", () => {
    const short = buildRivers([station(1, 4)], history.filter((r) => r.date >= "2022"), DATE);
    expect(short.stations[0].normal).toBeNull();
  });
});

describe("findProblem", () => {
  const stations = Array.from({ length: 124 }, (_, i) => ({ id: i, river: "Tajo", place: `E${i}`, flow: i < 4 ? null : 20, normal: 15, lon: -4, lat: 40, dam: i < 30 ? `Presa ${i}` : null }));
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
    expect(findProblem(change(124, { dam: null }))).toMatch(/inventario de presas/);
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
