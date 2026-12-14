import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  EARTHQUAKE_WINDOWS,
  findSnapshotProblem,
  isInCanary,
  isInSpainAndSurroundings,
  parseDateHeader,
  parseIgnDate,
  parseIgnSource,
  readGeoJsonVariable,
  serializeEarthquakeSnapshot,
} from "./terremotos.mjs";

const NOW = Date.UTC(2026, 11, 14, 15, 0, 0);
const LAST_MODIFIED = "Mon, 14 Dec 2026 14:55:00 GMT";
const DAY = 86_400_000;

const feature = ({ evid = "es1", coords = [-3.6, 37.1], mag = "1.5", fecha = "2026-12-14 10:00:00", fechalocal, loc = "NE DARRO.GR" } = {}) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates: coords },
  properties: {
    evid,
    typeplot: 0,
    mag,
    magtype: "mbLg",
    intensidad: "        ",
    depth: "12",
    fecha,
    fechalocal: fechalocal ?? fecha,
    loc,
    tipoint: " ",
  },
});

const FEATURES = [
  feature({ evid: "reciente", fecha: "2026-12-14 10:00:00", fechalocal: "1999-01-01 00:00:00" }),
  feature({ evid: "canaria", coords: [-16.4, 28.3], mag: "0.9", fecha: "2026-12-14 02:00:00", loc: "W ARAFO.ITF" }),
  feature({ evid: "tres-dias", fecha: "2026-12-11 14:00:00" }),
  feature({ evid: "diez-dias", fecha: "2026-12-04 13:00:00" }),
  feature({ evid: "italia", coords: [12.5, 41.9], fecha: "2026-12-14 09:00:00", loc: "SICILY, ITALY" }),
  feature({ evid: "canarias-norte", coords: [-15.2, 30.54], fecha: "2026-12-13 09:00:00", loc: "CANARY ISLANDS, SPAIN REG" }),
  feature({ evid: "reciente", fecha: "2026-12-14 10:00:00" }),
  feature({ evid: "fecha-mala", fecha: "2026-02-30 10:00:00" }),
  feature({ evid: "coordenadas-malas", coords: [-3.6, null], fecha: "2026-12-14 08:00:00" }),
  feature({ evid: "sin-magnitud", mag: "", fecha: "2026-12-14 09:00:00" }),
  feature({ evid: "futuro", fecha: "2026-12-14 18:30:00" }),
];

const source = (vars) =>
  Object.entries(vars)
    .map(([name, features]) => `var ${name} = ${JSON.stringify({ type: "FeatureCollection", features })};`)
    .join("\n\n");

describe("fechas y lectura del recurso del IGN", () => {
  it("lee fecha como UTC explícito y rechaza fechas imposibles", () => {
    expect(parseIgnDate("2026-12-14 10:14:39")).toBe(Date.UTC(2026, 11, 14, 10, 14, 39));
    expect(parseIgnDate("2026-02-30 10:00:00")).toBeNull();
    expect(parseIgnDate("2026-12-14 25:00:00")).toBeNull();
    expect(parseIgnDate("2026-12-14")).toBeNull();
    expect(parseIgnDate("")).toBeNull();
    expect(parseDateHeader("no es una fecha")).toBeNull();
    expect(parseDateHeader(LAST_MODIFIED)).toBe(Date.UTC(2026, 11, 14, 14, 55, 0));
  });

  it("extrae las variables sin eval, equilibrando llaves y respetando cadenas", () => {
    const text = 'ruido\nvar dias3 = {"type":"FeatureCollection","features":[{"properties":{"loc":"A } { B"}}]};\nvar dias10 = roto;';
    expect(readGeoJsonVariable(text, "dias3").value.features[0].properties.loc).toBe("A } { B");
    expect(readGeoJsonVariable(text, "dias10")).toEqual({ present: true, value: null });
    expect(readGeoJsonVariable(text, "dias30")).toEqual({ present: false, value: null });
  });
});

describe("normalización, tiempo y geografía", () => {
  const parsed = parseIgnSource(
    source({ dias3: FEATURES, dias10: FEATURES, dias30: FEATURES }),
    { now: NOW, lastModified: LAST_MODIFIED },
  );

  it("usa Last-Modified como hora real de actualización y filtra cada ventana en UTC", () => {
    expect(parsed.updated).toBe("2026-12-14T14:55:00.000Z");
    expect(parsed.updatedFrom).toBe("ign");
    expect(parsed.windows[3].earthquakes.map((q) => q.id)).toEqual(["reciente", "sin-magnitud", "canaria"]);
    expect(parsed.windows[10].earthquakes.map((q) => q.id)).toEqual(["reciente", "sin-magnitud", "canaria", "tres-dias"]);
    expect(parsed.windows[30].earthquakes.map((q) => q.id)).toEqual([
      "reciente",
      "sin-magnitud",
      "canaria",
      "tres-dias",
      "diez-dias",
    ]);
    expect(parsed.windows[3].earthquakes[0].time).toBe("2026-12-14T10:00:00.000Z");
    expect(parsed.windows[3].counts).toEqual({ source: 11, invalid: 3, outside: 2, expired: 2, duplicates: 1 });
    expect(parsed.windows[30].counts.expired).toBe(0);
  });

  it("deja la magnitud sin dato si no es un número válido y no inventa el dato local", () => {
    const [reciente, sinMagnitud] = parsed.windows[3].earthquakes;
    expect(reciente.magnitude).toBe(1.5);
    expect(reciente.place).toBe("NE DARRO.GR");
    expect(sinMagnitud.magnitude).toBeNull();
  });

  it("solo acepta España y su entorno, incluidas Canarias", () => {
    expect(isInSpainAndSurroundings(-3.6, 37.1)).toBe(true);
    expect(isInSpainAndSurroundings(-8.2, 41.9)).toBe(true);
    expect(isInSpainAndSurroundings(-0.5, 43.0)).toBe(true);
    expect(isInSpainAndSurroundings(-16.4, 28.3)).toBe(true);
    expect(isInCanary(-16.4, 28.3)).toBe(true);
    expect(isInCanary(-3.6, 37.1)).toBe(false);
    expect(isInSpainAndSurroundings(12.5, 41.9)).toBe(false);
    expect(isInSpainAndSurroundings(-15.2, 30.54)).toBe(false);
  });

  it("si no llega Last-Modified válido usa la hora de descarga y lo indica", () => {
    const fallback = parseIgnSource(source({ dias3: FEATURES }), { now: NOW, lastModified: "basura" });
    expect(fallback.updated).toBe("2026-12-14T15:00:00.000Z");
    expect(fallback.updatedFrom).toBe("descarga");
  });

  it("no se inventa ventanas que la fuente no envíe y admite una fuente vacía", () => {
    const partial = parseIgnSource(source({ dias3: [], dias10: [FEATURES[0]] }), { now: NOW, lastModified: LAST_MODIFIED });
    expect(Object.keys(partial.windows)).toEqual(["3", "10"]);
    expect(partial.windows[3].earthquakes).toEqual([]);
    expect(partial.windows[3].counts.source).toBe(0);
    expect(partial.windows[30]).toBeUndefined();
    expect(() => parseIgnSource("var otra = {};", { now: NOW })).toThrow(/ninguna de las ventanas/);
  });
});

describe("instantánea guardada", () => {
  const data = parseIgnSource(source({ dias3: FEATURES, dias10: FEATURES, dias30: FEATURES }), {
    now: NOW,
    lastModified: LAST_MODIFIED,
  });

  it("serializa y valida la instantánea", () => {
    const text = serializeEarthquakeSnapshot(data);
    const reparsed = JSON.parse(text);
    expect(findSnapshotProblem(reparsed)).toBeNull();
    expect(reparsed.windows[3].earthquakes).toHaveLength(3);
    expect(findSnapshotProblem({ ...reparsed, updated: "mala" })).toMatch(/fecha/);
    expect(findSnapshotProblem({ ...reparsed, windows: {} })).toMatch(/ventana/);
  });

  it("la instantánea publicada cubre las tres ventanas y solo trae España y su entorno", () => {
    const published = JSON.parse(readFileSync("public/data/terremotos.json", "utf8"));
    expect(findSnapshotProblem(published)).toBeNull();
    const updated = Date.parse(published.updated);
    for (const days of EARTHQUAKE_WINDOWS) {
      const window = published.windows[days];
      expect(window, `ventana de ${days} días`).toBeDefined();
      expect(window.earthquakes.length).toBeGreaterThan(0);
      expect(window.earthquakes.length).toBeLessThanOrEqual(window.counts.source);
      const times = window.earthquakes.map((q) => Date.parse(q.time));
      const oldest = Math.min(...times);
      const newest = Math.max(...times);
      // La fuente llena la ventana, no es solo un puñado de horas recientes.
      expect(updated - oldest, `cobertura de ${days} días`).toBeGreaterThanOrEqual((days - 1) * DAY);
      expect(updated - oldest).toBeLessThanOrEqual(days * DAY);
      expect(updated - newest).toBeGreaterThanOrEqual(0);
      expect(new Set(window.earthquakes.map((q) => q.id)).size).toBe(window.earthquakes.length);
      for (const q of window.earthquakes) {
        expect(isInSpainAndSurroundings(q.lon, q.lat), `${q.id} fuera de zona`).toBe(true);
        expect(Date.parse(q.time)).toBeLessThanOrEqual(updated + 60 * 60 * 1000);
        expect(Date.parse(q.time)).toBeGreaterThanOrEqual(updated - days * DAY);
      }
    }
  });
});
