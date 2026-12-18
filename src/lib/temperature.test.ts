import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PROVINCES } from "@/constants/provinces";
import { placeOfProvince } from "@/components/WeekTemperature";
import type { TemperaturePlace, WeeklyTemperature } from "./api/temperatura";
import {
  compareTemperature,
  countClasses,
  difference,
  formatDegrees,
  formatDifference,
  formatTemp,
  placeSentence,
  placesOfBasin,
  shortComparison,
  temperatureClass,
  temperatureDots,
} from "./temperature";

const place = (name: string, temp: number | null, normal: number | null, extra: Partial<TemperaturePlace> = {}): TemperaturePlace => ({
  name,
  code: null,
  basin: "Tajo",
  station: name,
  id: name,
  lat: 40.4,
  lon: -3.7,
  temp,
  normal,
  ...extra,
});

describe("temperatureClass", () => {
  it("calls less than a degree the usual, and three or more much colder or warmer", () => {
    expect(temperatureClass(place("a", 7.4, 7.5))).toBe("normal");
    expect(temperatureClass(place("a", 8.4, 7.5))).toBe("normal");
    expect(temperatureClass(place("a", 8.5, 7.5))).toBe("warmer");
    expect(temperatureClass(place("a", 6.5, 7.5))).toBe("colder");
    expect(temperatureClass(place("a", 2.6, 6))).toBe("much-colder");
    expect(temperatureClass(place("a", 10.5, 7.5))).toBe("much-warmer");
    expect(temperatureClass(place("a", null, null))).toBeNull();
  });

  it("rounds the difference to a decimal before comparing", () => {
    // 7.7 - 6.2 is 1.5000000000000004 in floating point.
    expect(difference(place("a", 7.7, 6.2))).toBe(1.5);
    expect(difference(place("a", 7.6, 7.5))).toBe(0.1);
  });
});

describe("texts", () => {
  it("writes temperatures and degrees in Spanish", () => {
    expect(formatTemp(7)).toBe("7,0 °C");
    expect(formatTemp(-0.4)).toBe("-0,4 °C");
    expect(formatDegrees(1)).toBe("1 grado");
    expect(formatDegrees(-2)).toBe("2 grados");
    expect(formatDegrees(1.5)).toBe("1,5 grados");
    expect(formatDifference(1.5)).toBe("+1,5");
    expect(formatDifference(-0.4)).toBe("−0,4");
    expect(formatDifference(0)).toBe("0");
  });

  it("compares with the usual", () => {
    expect(compareTemperature(place("a", 7.7, 6.2))).toBe("Son 1,5 grados más de lo normal en estas fechas, que es 6,2 °C.");
    expect(compareTemperature(place("a", 5, 6))).toBe("Es 1 grado menos de lo normal en estas fechas, que es 6,0 °C.");
    expect(compareTemperature(place("a", 7.4, 7.5))).toBe("Está cerca de lo normal en estas fechas: 7,5 °C.");
    expect(compareTemperature(place("a", 7.5, 7.5))).toBe("Es justo lo normal en estas fechas.");
    expect(compareTemperature(place("a", null, null))).toBe("No hay dato suficiente esta semana.");
  });

  it("compares in short, for a list", () => {
    expect(shortComparison(place("a", 3.1, 4.6))).toBe("1,5 grados menos de lo normal (4,6 °C)");
    expect(shortComparison(place("a", 7.4, 7.5))).toBe("cerca de lo normal (7,5 °C)");
  });

  it("says which week", () => {
    const week = { from: "2026-12-08", to: "2026-12-14" };
    expect(placeSentence(week, place("Madrid", 7.4, 7.5))).toBe("Del 8 al 14 de diciembre, la temperatura media en Madrid fue de 7,4 °C.");
    expect(placeSentence({ from: "2026-11-28", to: "2026-12-04" }, place("Madrid", 7.4, 7.5))).toMatch(/^Del 28 de noviembre al 4 de diciembre,/);
    expect(placeSentence(week, place("Ceuta", null, null))).toBeNull();
  });
});

const data: WeeklyTemperature = {
  from: "2026-12-08",
  to: "2026-12-14",
  places: [
    place("Madrid", 7.4, 7.5, { code: "28" }),
    place("Toledo", 9, 7.5, { code: "45" }),
    place("Guadalajara", 4, 7.5, { code: "19" }),
    place("Ceuta", null, null, { code: "51", basin: "Ceuta" }),
    place("La Palma", 20.6, 19.8, { basin: "La Palma", lon: -17.75, lat: 28.63 }),
  ],
};

describe("places", () => {
  it("finds the places of a basin or an island with data", () => {
    expect(placesOfBasin(data, "Tajo").map((p) => p.name)).toEqual(["Madrid", "Toledo", "Guadalajara"]);
    expect(placesOfBasin(data, "Ceuta")).toEqual([]);
  });

  it("finds the capital of a province by its name, as the pages of provinces write it", () => {
    expect(placeOfProvince(data, "Toledo")?.name).toBe("Toledo");
    expect(placeOfProvince(data, "Ceuta")?.name).toBe("Ceuta");
    expect(placeOfProvince(data, "Ninguna")).toBeUndefined();
  });

  it("counts the warmer and colder places, out of those with data", () => {
    expect(countClasses(data)).toEqual({ total: 4, warmer: 1, colder: 1 });
  });

  it("puts the Canary places in the inset", () => {
    const dots = temperatureDots(data.places, { x: 1000, y: 2000 });
    expect(dots.find((d) => d.place.name === "La Palma")!.x).toBeGreaterThan(1000);
    expect(dots.find((d) => d.place.name === "Madrid")!.y).toBeLessThan(2000);
  });
});

describe("the published file", () => {
  const published: WeeklyTemperature = JSON.parse(readFileSync("public/data/temperatura.json", "utf8"));

  it("has the capital of every province of the pages of provinces", () => {
    for (const p of PROVINCES) expect(placeOfProvince(published, p.name), p.name).toBeDefined();
  });

  it("has a week of seven days", () => {
    expect((Date.parse(published.to) - Date.parse(published.from)) / 86_400_000).toBe(6);
  });
});
