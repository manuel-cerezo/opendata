import { describe, expect, it } from "vitest";
import {
  SIZE,
  STEPS,
  areaKm2,
  cleanCapacity,
  coverageRadii,
  distanceKm,
  inside,
  matchReservoirs,
  nameScore,
  nameVariants,
  serialize,
  silhouette,
  simplify,
  tokens,
} from "./siluetas.mjs";

/** Un rectángulo en [lon, lat], cerrado como los da ArcGIS. */
const box = (lon, lat, w, h) => [
  [lon, lat],
  [lon, lat + h],
  [lon + w, lat + h],
  [lon + w, lat],
  [lon, lat],
];
const feature = (code, name, capacity, rings) => {
  const points = rings.flat();
  const lons = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  return { code, name, capacity, rings, bbox: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] };
};
const reservoir = (slug, name, lon, lat, capacity) => ({ slug, name, lon, lat, capacity });

describe("nombres", () => {
  it("compara sin tildes, artículos ni signos", () => {
    expect(tokens("Vellón,El-(Pedrezuela)")).toEqual(["vellon", "pedrezuela"]);
    expect(tokens("SERENA, LA")).toEqual(["serena"]);
    expect(tokens("Nª Sª de Agavanzal")).toEqual(["nuestra", "senora", "agavanzal"]);
  });

  it("prueba cada nombre del embalse por separado", () => {
    expect(nameVariants("Tremp ó Talárn")).toEqual([["tremp", "talarn"], ["tremp"], ["talarn"]]);
    expect(nameScore("Tremp ó Talárn", "TALARN")).toBe(1);
    expect(nameScore("Torrejón (Tajo - Tietar)", "TORREJON TAJO")).toBeGreaterThan(0.6);
  });

  it("prefiere el nombre exacto y perdona una letra", () => {
    expect(nameScore("La Serena", "SERENA, LA")).toBe(1);
    expect(nameScore("Alcántara", "ALCANTARA")).toBeGreaterThan(nameScore("Alcántara", "MATA DE ALCANTARA"));
    expect(nameScore("Borbollon", "BORBOLLÓN")).toBe(1);
    expect(nameScore("Eúgui", "EUGUI")).toBe(1);
    expect(nameScore("Cijara", "CIJARA II")).toBeLessThan(1);
    expect(nameScore("Cijara", "ORELLANA")).toBe(0);
  });
});

describe("capacidad del inventario", () => {
  it("corrige las fichas multiplicadas por mil millones", () => {
    expect(cleanCapacity(33_191_000_000)).toBeCloseTo(33.191);
    expect(cleanCapacity(8_085_000_000)).toBeCloseTo(8.085);
    expect(cleanCapacity(3219)).toBe(3219);
    expect(cleanCapacity(0)).toBeNull();
    expect(cleanCapacity(null)).toBeNull();
  });
});

describe("geometría", () => {
  const square = box(-4, 40, 0.1, 0.1);

  it("mide la distancia a un polígono, 0 si el punto está dentro", () => {
    expect(distanceKm(-3.95, 40.05, [square])).toBe(0);
    // 0,01° de latitud al sur del borde: 1,1 km.
    expect(distanceKm(-3.95, 39.99, [square])).toBeCloseTo(1.106, 2);
  });

  it("respeta los huecos (islas)", () => {
    // ArcGIS da los huecos en sentido contrario al contorno.
    const hole = box(-3.97, 40.03, 0.04, 0.04).reverse();
    expect(inside([0.5, 0.5], [[[0, 0], [0, 1], [1, 1], [1, 0]]])).toBe(true);
    expect(distanceKm(-3.95, 40.05, [square, hole])).toBeGreaterThan(0);
    expect(areaKm2([square, hole])).toBeLessThan(areaKm2([square]));
    expect(areaKm2([square])).toBeCloseTo(8.53 * 11.06, 0);
  });

  it("simplifica sin perder las esquinas", () => {
    const wobbly = [[0, 0], [5, 0.01], [10, 0], [10, 5], [10.01, 7], [10, 10], [0, 10], [0, 0]];
    expect(simplify(wobbly, 0.1)).toEqual([[0, 0], [10, 0], [10, 10], [0, 10]]);
  });
});

describe("matchReservoirs", () => {
  const serena = feature(2127, "SERENA, LA", 3219, [box(-5.42, 38.9, 0.25, 0.05)]);
  const otra = feature(1, "ZUJAR", 302, [box(-5.6, 38.9, 0.05, 0.05)]);
  const dique = feature(2, "DIQUE DE LA SERENA", 3, [box(-5.4135, 38.9127, 0.00001, 0.00001)]);
  const lejos = feature(3, "CIJARA", 1505, [box(-4.9, 39.3, 0.1, 0.1)]);

  it("casa por nombre y posición, y descarta diques sin superficie", () => {
    const [row] = matchReservoirs([reservoir("la-serena", "La Serena", -5.4135, 38.9127, 3219)], [dique, otra, serena]);
    expect(row).toMatchObject({ code: 2127, status: "ok", km: 0, nameScore: 1, capacityRatio: 1 });
  });

  it("marca como dudoso otro nombre con la misma capacidad", () => {
    const [row] = matchReservoirs([reservoir("lechago", "Lechago", -5.4, 38.92, 3200)], [serena]);
    expect(row.status).toBe("dudoso");
  });

  it("no inventa nada lejos o sin parecido", () => {
    const [far, unlike] = matchReservoirs(
      [reservoir("cijara", "Cijara", -5.4, 38.92, 1505), reservoir("x", "Valdepatao", -5.4, 38.92, 6)],
      [lejos, serena],
    );
    expect(far.status).toBe("sin");
    expect(unlike.status).toBe("sin");
  });

  it("obedece las correcciones a mano, también con varios polígonos", () => {
    const rows = matchReservoirs(
      [reservoir("la-serena", "La Serena", -5.4135, 38.9127, 3219), reservoir("zujar", "Zújar", -5.58, 38.92, 302), reservoir("x", "X", 0, 0, 1)],
      [serena, otra],
      { "la-serena": null, zujar: [1, 2127], x: 999 },
    );
    expect(rows[0]).toMatchObject({ status: "sin", reason: "descartado a mano" });
    expect(rows[1]).toMatchObject({ status: "ok", code: [1, 2127] });
    expect(rows[1].feature.rings).toHaveLength(2);
    expect(rows[2].status).toBe("sin");
  });

  it("avisa cuando dos embalses se quedan el mismo polígono", () => {
    const rows = matchReservoirs(
      [reservoir("a", "La Serena", -5.4135, 38.9127, 3219), reservoir("b", "Serena", -5.3, 38.92, 3219)],
      [serena],
    );
    expect(rows.map((row) => row.status)).toEqual(["dudoso", "dudoso"]);
  });
});

describe("silhouette", () => {
  // Un embalse alargado de oeste a este con la presa en el extremo oeste.
  const rings = [box(-5.4, 38.9, 0.2, 0.02)];
  const shape = silhouette(rings, [-5.4, 38.91]);

  it("dibuja con el norte arriba y el lado mayor a escala fija", () => {
    expect(shape.w).toBe(SIZE);
    expect(shape.h).toBeGreaterThan(0);
    expect(shape.h).toBeLessThan(SIZE / 5);
    expect(shape.km).toBeCloseTo(17.33, 1);
    expect(shape.d).toMatch(/^M\d+ \d+l[-\d ]+z$/);
    expect(shape.dam).toEqual([0, Math.round(shape.h / 2)]);
  });

  it("guarda cuánto se aleja el agua de la presa en cada 5 %", () => {
    expect(shape.r).toHaveLength(STEPS + 1);
    expect([...shape.r].sort((a, b) => a - b)).toEqual(shape.r);
    // En un rectángulo con la presa en un lado, la mitad del agua llega a la mitad.
    expect(shape.r[10]).toBeGreaterThan(SIZE * 0.45);
    expect(shape.r[10]).toBeLessThan(SIZE * 0.55);
  });

  it("los radios cubren lo que dicen", () => {
    const radii = coverageRadii([[[0, 0], [100, 0], [100, 100], [0, 100]]], [50, 50]);
    // El círculo que cubre la cuarta parte de un cuadrado de 100 mide √(2500/π).
    expect(radii[5]).toBeCloseTo(Math.sqrt(2500 / Math.PI), -0.5);
  });

  it("escribe un fichero ordenado solo con los que tienen silueta", () => {
    const text = serialize({ name: "Inventario" }, [
      { slug: "b", status: "ok", code: 2, shape: { w: 1 } },
      { slug: "a", status: "dudoso", code: 1, shape: { w: 2 } },
      { slug: "c", status: "sin", code: null },
    ]);
    const json = JSON.parse(text);
    expect(Object.keys(json.shapes)).toEqual(["a", "b"]);
    expect(json.shapes.a).toEqual({ code: 1, w: 2 });
    expect(json.source.name).toBe("Inventario");
  });
});
