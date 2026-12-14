import { describe, expect, it } from "vitest";
import type { Airport } from "./api/aeropuertos";
import published from "../../public/data/aeropuertos.json";
import { airportDots, airportRadius, changeClass, compareText, formatChange, formatMonth, formatPassengers } from "./airports";
import { MAP_HEIGHT, MAP_WIDTH } from "./spainMap";

const airport = (code: string, lon: number | null, lat: number | null, passengers: number): Airport => ({
  code,
  name: code,
  lon,
  lat,
  passengers,
  previous: null,
  change: null,
});

describe("airports", () => {
  it("rounds the figures for sentences", () => {
    expect(formatPassengers(6_078_216)).toBe("6,1 millones");
    expect(formatPassengers(999_600)).toBe("1,0 millones");
    expect(formatPassengers(927_539)).toBe("928.000");
    expect(formatPassengers(48_543)).toBe("48.500");
    expect(formatPassengers(9026)).toBe("9000");
    expect(formatMonth("2026-06")).toBe("junio de 2026");
  });

  it("writes the change with one decimal under 10 %", () => {
    expect(formatChange(4.43)).toBe("+4,4 %");
    expect(formatChange(-6.19)).toBe("−6,2 %");
    expect(formatChange(190.97)).toBe("+191 %");
    expect(formatChange(0.01)).toBe("0 %");
  });

  it("sorts the changes into the classes of the legend", () => {
    expect([12, 4.4, 0.5, -0.9, -3, -10.7, null].map(changeClass)).toEqual(["much", "more", "same", "same", "less", "muchLess", null]);
  });

  it("compares with the same month a year earlier", () => {
    expect(compareText({ change: 4.43, previous: 5_820_426 }, "2025-06")).toBe(
      "Un 4,4 % más que en junio de 2025, cuando fueron 5,8 millones.",
    );
    expect(compareText({ change: -10.71, previous: 308_947 }, "2025-06")).toBe(
      "Un 11 % menos que en junio de 2025, cuando fueron 309.000.",
    );
    expect(compareText({ change: -0.2, previous: 48_638 }, "2025-06")).toBe("Casi los mismos que en junio de 2025, cuando fueron 48.600.");
    expect(compareText({ change: 190.97, previous: 3102 }, "2025-06")).toBe("El triple que en junio de 2025, cuando fueron 3100.");
    expect(compareText({ change: null, previous: null }, "2025-06")).toBe("No hay dato de junio de 2025 para comparar.");
  });

  it("draws circles whose areas follow the passengers, including the smallest", () => {
    expect(airportRadius(4_000_000) ** 2 / airportRadius(1_000_000) ** 2).toBeCloseTo(4);
    expect(airportRadius(9026) ** 2 / airportRadius(6_078_216) ** 2).toBeCloseTo(9026 / 6_078_216);
    const dots = airportDots(
      [airport("LEVD", -4.85, 41.7, 9026), airport("LEMD", -3.57, 40.49, 6_078_216), airport("GCLP", -15.39, 27.93, 1_175_165), airport("XXXX", null, null, 50)],
      { x: 589, y: 364 },
    );
    expect(dots.map((d) => d.airport.code)).toEqual(["LEMD", "GCLP", "LEVD"]);
    // Gran Canaria, in the inset.
    expect(dots[1].x).toBeGreaterThan(589);
    expect(dots[1].y).toBeGreaterThan(364);
  });

  it("places every published airport on the map", () => {
    const dots = airportDots(published.airports, { x: MAP_WIDTH - 123, y: MAP_HEIGHT - 68 });
    expect(dots).toHaveLength(published.airports.length);
    for (const { x, y, airport: a } of dots) {
      expect(x, a.code).toBeGreaterThan(0);
      expect(x, a.code).toBeLessThan(MAP_WIDTH);
      expect(y, a.code).toBeGreaterThan(0);
      expect(y, a.code).toBeLessThan(MAP_HEIGHT);
    }
  });
});
