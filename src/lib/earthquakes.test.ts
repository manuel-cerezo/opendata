import { describe, expect, it } from "vitest";
import type { Earthquake, EarthquakeData, EarthquakeWindow } from "./api/terremotos";
import {
  availableWindows,
  earthquakeDots,
  formatDepth,
  formatMagnitude,
  formatQuakeTime,
  isDataStale,
  isFutureUpdate,
  largestQuake,
  QUAKE_CLASSES,
  quakeClass,
  quakeColor,
  quakeRadius,
  resolveWindow,
  updatedLabel,
} from "./earthquakes";
import { CANARY_PROJECTION, MAP_HEIGHT, MAP_WIDTH } from "./spainMap";

const quake = (overrides: Partial<Earthquake> = {}): Earthquake => ({
  id: "es1",
  time: "2026-12-14T10:14:39.000Z",
  timestamp: Date.parse("2026-12-14T10:14:39.000Z"),
  lon: -3.6,
  lat: 37.1,
  magnitude: 1.5,
  magnitudeType: "mbLg",
  depthKm: 12,
  intensity: null,
  place: "NE DARRO.GR",
  ...overrides,
});

const windowOf = (days: 3 | 10 | 30, earthquakes: Earthquake[] = [quake()]): EarthquakeWindow => ({
  days,
  earthquakes,
  counts: { source: earthquakes.length, invalid: 0, outside: 0, expired: 0, duplicates: 0 },
});

const dataWith = (windows: EarthquakeData["windows"]): EarthquakeData => ({
  source: {
    name: "Instituto Geográfico Nacional (IGN)",
    dataset: "Red Sísmica Nacional",
    url: "https://www.ign.es/web/ign/portal/ultimos-terremotos",
    dataUrl: "https://www.ign.es/web/resources/sismologia/tproximos/terremotos.js",
    license: "CC BY 4.0",
    licenseNote: "Orden FOM/2807/2015",
    licenseUrl: "https://www.ign.es/web/ign/portal/info-aviso-legal",
  },
  updated: "2026-12-14T15:08:01.000Z",
  updatedFrom: "ign",
  windows,
});

describe("earthquakes", () => {
  it("clasifica y dibuja los círculos según la magnitud", () => {
    expect([null, 0.4, 1.9, 2, 2.9, 3, 3.9, 4, 6].map(quakeClass)).toEqual([
      "unknown",
      "minor",
      "minor",
      "light",
      "light",
      "moderate",
      "moderate",
      "strong",
      "strong",
    ]);
    expect(quakeColor(null)).not.toBe(quakeColor(1));
    expect(QUAKE_CLASSES.map((c) => c.label)).toEqual(["Menos de 2", "De 2 a 2,9", "De 3 a 3,9", "4 o más"]);
    expect(quakeRadius(4.5)).toBeGreaterThan(quakeRadius(2));
    expect(quakeRadius(null)).toBe(1.4);
    expect(quakeRadius(null)).toBeLessThan(quakeRadius(1));
    expect(quakeRadius(20)).toBe(quakeRadius(8));
  });

  it("coloca Canarias en el recuadro y el resto en el mapa principal", () => {
    const inset = { x: MAP_WIDTH - 123, y: MAP_HEIGHT - 68 };
    const mainland = quake({ id: "peninsula" });
    const canary = quake({ id: "canaria", lon: -16.4, lat: 28.3, magnitude: 3.2 });
    const dots = earthquakeDots([mainland, canary], inset);
    expect(dots.map((d) => d.earthquake.id)).toEqual(["canaria", "peninsula"]);
    const at = (id: string) => dots.find((d) => d.earthquake.id === id)!;
    expect(at("canaria").x).toBeCloseTo(inset.x + (-16.4 - CANARY_PROJECTION.lon0) * CANARY_PROJECTION.kx, 1);
    expect(at("canaria").y).toBeCloseTo(inset.y + (CANARY_PROJECTION.lat0 - 28.3) * CANARY_PROJECTION.ky, 1);
    expect(at("peninsula").x).toBeGreaterThan(0);
    expect(at("peninsula").y).toBeGreaterThan(0);
    expect(earthquakeDots([quake({ lon: NaN })], inset)).toEqual([]);
  });

  it("resuelve la ventana pedida con las que la fuente cubre", () => {
    const windows = { 3: windowOf(3), 10: windowOf(10) };
    expect(availableWindows(windows)).toEqual([3, 10]);
    expect(resolveWindow(windows, 10)).toBe(10);
    expect(resolveWindow(windows, 30)).toBe(3);
    expect(resolveWindow({}, 30)).toBeNull();
    expect(resolveWindow(dataWith(windows).windows, 3)).toBe(3);
  });

  it("formatea fechas, magnitudes y profundidades en UTC", () => {
    expect(formatQuakeTime("2026-12-14T10:14:39.000Z")).toBe("14/12/2026 10:14:39 UTC");
    expect(formatQuakeTime("2026-12-14T23:05:09.000Z")).toBe("14/12/2026 23:05:09 UTC");
    expect(formatQuakeTime("mala")).toBe("—");
    expect(formatMagnitude(1.5)).toBe("1,5");
    expect(formatMagnitude(null)).toBe("sin dato");
    expect(formatDepth(12)).toBe("12 km");
    expect(formatDepth(null)).toBe("sin dato");
  });

  it("distingue la hora real del IGN de la de descarga y avisa de datos antiguos o del futuro", () => {
    const base = dataWith({ 3: windowOf(3) });
    expect(updatedLabel(base)).toBe("Actualizado por el IGN el 14/12/2026 15:08:01 UTC");
    expect(updatedLabel({ ...base, updatedFrom: "descarga" })).toBe(
      "Descargado el 14/12/2026 15:08:01 UTC (el IGN no indica la hora de actualización)",
    );
    const updated = Date.parse(base.updated);
    expect(isDataStale(base.updated, updated + 10 * 60_000)).toBe(false);
    expect(isDataStale(base.updated, updated + 21 * 60_000)).toBe(true);
    expect(isDataStale("mala")).toBe(true);
    expect(isFutureUpdate(base.updated, updated - 10 * 60_000)).toBe(true);
    expect(isFutureUpdate(base.updated, updated)).toBe(false);
  });

  it("encuentra el mayor terremoto con magnitud", () => {
    expect(largestQuake([])).toBeNull();
    expect(largestQuake([quake({ id: "a", magnitude: null }), quake({ id: "b", magnitude: 3.2 }), quake({ id: "c", magnitude: 1.1 })])?.id).toBe("b");
  });
});
