import { describe, expect, it } from "vitest";
import type { RainStation } from "./api/pluviometros";
import { project } from "./spainMap";
import { compareRain, formatMm, rainClass, stationDots } from "./weeklyRain";

const station = (rain: number, normal: number | null, lon = -3.7, lat = 40.4): RainStation => ({
  id: 1, name: "Madrid", zone: "Tajo", lon, lat, rain, normal,
});

describe("rainClass", () => {
  it("compares the week with the usual rain of those dates", () => {
    expect(rainClass(station(0, 42))).toBe("less");
    expect(rainClass(station(12, 10))).toBe("normal");
    expect(rainClass(station(20, 10))).toBe("more");
    expect(rainClass(station(65, 10))).toBe("much");
    expect(rainClass(station(3, null))).toBeNull();
  });

  it("does not make much of a litre in dry weeks", () => {
    expect(rainClass(station(0, 0.6))).toBe("normal");
    expect(rainClass(station(1.8, 0.2))).toBe("more");
  });
});

describe("compareRain", () => {
  it("says it in words", () => {
    expect(compareRain(station(0, 42.4))).toBe("No ha llovido, y en estas fechas suelen caer 42 mm.");
    expect(compareRain(station(64.8, 10))).toBe("Son unas 6 veces lo normal: en estas fechas suelen caer 10 mm.");
    expect(compareRain(station(44, 21))).toBe("Es el doble de lo normal: en estas fechas suelen caer 21 mm.");
    expect(compareRain(station(11, 10))).toMatch(/^Es lo habitual/);
  });
});

describe("formatMm", () => {
  it("keeps one decimal only for small amounts", () => {
    expect(formatMm(5.8)).toBe("5,8 mm");
    expect(formatMm(64.8)).toBe("65 mm");
    expect(formatMm(0)).toBe("0 mm");
  });
});

describe("stationDots", () => {
  const inset = { x: 589, y: 364 };
  const dots = stationDots([station(0, 5), station(64.8, 10, -0.47, 39.48), station(1.8, 9.6, -16.26, 28.46)], inset);

  it("puts the largest first and Madrid where the reservoirs are", () => {
    expect(dots[0].station.rain).toBe(64.8);
    // To the hundredth of a unit, for the prerendered HTML.
    const { x, y } = project({ lon: -3.7, lat: 40.4 });
    expect(dots.find((d) => d.station.rain === 0)).toMatchObject({ x: expect.closeTo(x, 2), y: expect.closeTo(y, 2) });
  });

  it("puts the Canary Islands inside their inset", () => {
    const tenerife = dots.find((d) => d.station.lon < -12)!;
    expect(tenerife.x).toBeGreaterThan(inset.x);
    expect(tenerife.x).toBeLessThan(inset.x + 112);
    expect(tenerife.y).toBeGreaterThan(inset.y);
    expect(tenerife.y).toBeLessThan(inset.y + 56);
  });
});
