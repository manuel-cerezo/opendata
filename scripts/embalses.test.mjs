import { describe, expect, it } from "vitest";
import {
  archiveCsv,
  buildArchive,
  buildSnapshot,
  findProblem,
  readableName,
  reservoirsCsv,
  sameWeekYearsAgo,
  slugify,
} from "./embalses.mjs";

const YEARS = Array.from({ length: 10 }, (_, i) => `${2025 - i}-12-08`);
const row = (id, nombre, agua, total = 100) => ({
  EMBALSE_ID: id,
  embalse_nombre: nombre,
  ambito_nombre: "Miño - Sil",
  Uso: id % 2 ? "Consuntivo" : "Hidroeléctrico",
  energia_actual: id % 2 ? 0 : 30,
  energia_total: id % 2 ? 0 : 90,
  agua_actual: agua,
  agua_total: total,
  lon: -5.12345678,
  lat: 38.5,
});
const compare = { date: "2026-12-08", previous: "2026-12-01", years: YEARS };

describe("nombres", () => {
  it("devuelve el artículo a su sitio", () => {
    expect(readableName("Atazar, El")).toBe("El Atazar");
    expect(readableName("Alsa - Mediajo")).toBe("Alsa - Mediajo");
  });
  it("quita acentos y signos del slug", () => {
    expect(slugify("Agrio (Aznalcóllar)")).toBe("agrio-aznalcollar");
  });
});

describe("sameWeekYearsAgo", () => {
  it("elige el boletín más próximo", () => {
    expect(sameWeekYearsAgo(["2025-12-02", "2025-12-09"], "2026-12-08", 1)).toBe("2025-12-09");
  });
  it("devuelve null si falta esa semana", () => {
    expect(sameWeekYearsAgo(["2025-10-07"], "2026-12-08", 1)).toBeNull();
  });
});

describe("buildSnapshot", () => {
  const history = [
    { id: 1, date: "2026-12-01", water: 50 },
    ...YEARS.map((date, i) => ({ id: 1, date, water: 10 + i })),
    { id: 2, date: "2025-12-08", water: 5 },
  ];
  const snapshot = buildSnapshot([row(1, "Uno", 40), row(2, "Dos", 20)], history, compare);

  it("compara con la semana, el año anterior y las medias de cinco y diez años", () => {
    expect(snapshot.reservoirs[0]).toMatchObject({
      basin: "Miño-Sil", weekChange: -10, yearAgo: 10, fiveYearMean: 12, tenYearMean: 14.5,
    });
  });
  it("no inventa una media cuando faltan años", () => {
    expect(snapshot.reservoirs[1]).toMatchObject({ weekChange: null, yearAgo: 5, fiveYearMean: null, tenYearMean: null });
  });
  it("suma los totales", () => {
    expect(snapshot.totals).toMatchObject({ water: 60, capacity: 200, yearAgo: 15 });
  });
  it("guarda dónde está cada embalse y el porcentaje de cada semana", () => {
    const weeks = [{ date: "2026-12-01", water: 1, capacity: 3 }];
    const { reservoirs, history: series } = buildSnapshot([row(1, "Uno", 40)], [], compare, weeks);
    expect(reservoirs[0]).toMatchObject({ lon: -5.1235, lat: 38.5 });
    expect(series).toEqual([["2026-12-01", 33.3]]);
  });
  it("distingue los nombres repetidos con el id", () => {
    const { reservoirs } = buildSnapshot([row(1, "Baños", 1), row(2, "Baños", 1)], [], compare);
    expect(reservoirs.map((r) => r.slug)).toEqual(["banos-1", "banos-2"]);
  });
  it("no confunde una semana sin datos con cero agua", () => {
    const { totals } = buildSnapshot([row(1, "Uno", 40)], [], compare);
    expect(totals).toMatchObject({ weekChange: null, yearAgo: null, tenYearMean: null });
  });
});

describe("uso", () => {
  it("separa consumo e hidroeléctricos", () => {
    const { reservoirs } = buildSnapshot([row(1, "Uno", 1), row(2, "Dos", 1)], [], compare);
    expect(reservoirs.map((r) => r.use)).toEqual(["supply", "hydro"]);
  });
  it("guarda la energía solo de los que tienen central", () => {
    const { reservoirs } = buildSnapshot([row(1, "Uno", 1), row(2, "Dos", 1)], [], compare);
    expect(reservoirs[0].energy).toBeUndefined();
    expect(reservoirs[1]).toMatchObject({ energy: 30, energyCapacity: 90 });
  });
});

describe("buildArchive", () => {
  const names = new Map([[1, "Miño-Sil"], [2, "Duero"]]);
  const archive = buildArchive(
    [
      { date: "1988-01-12", basinId: 1, water: 30, capacity: 100 },
      { date: "1988-01-05", basinId: 1, water: 20, capacity: 100 },
      { date: "1988-01-05", basinId: 2, water: 10, capacity: 50 },
    ],
    names,
  );
  it("ordena las semanas y calcula España y cada cuenca", () => {
    expect(archive).toEqual({
      date: "1988-01-12",
      dates: ["1988-01-05", "1988-01-12"],
      spain: [20, 30],
      basins: { "Miño-Sil": [20, 30], Duero: [20, null] },
    });
  });
});

describe("findProblem", () => {
  const good = () =>
    buildSnapshot(Array.from({ length: 375 }, (_, i) => row(i, `Embalse ${i}`, 50)), [], compare);

  it("acepta un boletín normal", () => {
    expect(findProblem(good(), null)).toBeNull();
  });
  it("rechaza un boletín incompleto, vacío de datos o antiguo", () => {
    const few = good();
    few.reservoirs = few.reservoirs.slice(0, 100);
    expect(findProblem(few, null)).toMatch(/100 embalses/);

    const broken = good();
    broken.reservoirs[0].water = null;
    expect(findProblem(broken, null)).toMatch(/no válidos/);

    expect(findProblem(good(), { date: "2026-12-15" })).toMatch(/anterior/);
  });
});

describe("CSV", () => {
  const lines = (csv) => csv.slice(1).trimEnd().split("\r\n");

  it("da una fila por embalse, con las columnas en castellano y en orden", () => {
    const history = [{ id: 1, date: "2026-12-01", water: 50 }];
    const snapshot = buildSnapshot([row(1, "Atazar, El", 40), row(2, "Dos", 33.3, 50)], history, compare);
    const [header, ...rows] = lines(reservoirsCsv(snapshot));
    expect(header.split(";")).toEqual([
      "Embalse", "Cuenca", "Uso", "Capacidad (hm³)", "Agua embalsada (hm³)", "Llenado (%)",
      "Cambio en la semana (hm³)", "Hace un año (hm³)", "Media de los últimos 5 años (hm³)",
      "Media de los últimos 10 años (hm³)", "Electricidad posible con el agua de ahora (GWh)",
      "Electricidad posible con el embalse lleno (GWh)", "Fecha del boletín", "Código del Ministerio",
      "Longitud", "Latitud",
    ]);
    expect(rows).toEqual([
      "El Atazar;Miño-Sil;Consumo;100;40;40;-10;;;;;;2026-12-08;1;-5,1235;38,5",
      "Dos;Miño-Sil;Hidroeléctrico;50;33,3;66,6;;;;;30;90;2026-12-08;2;-5,1235;38,5",
    ]);
  });

  it("da el histórico en ancho: una fila por semana y una columna por serie, con las cuencas en orden", () => {
    const archive = {
      date: "1988-01-12",
      dates: ["1988-01-05", "1988-01-12"],
      spain: [20, 30.5],
      basins: { "Miño-Sil": [20, 30], Duero: [20, null] },
    };
    expect(lines(archiveCsv(archive))).toEqual([
      "Fecha;España (%);Duero (%);Miño-Sil (%)",
      "1988-01-05;20;20;20",
      "1988-01-12;30,5;;30",
    ]);
  });
});
