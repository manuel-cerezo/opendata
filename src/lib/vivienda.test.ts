import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { HousingValues } from "./api/vivienda";
import { MAX_DESCRIPTION } from "./pagesSeo";
import {
  bubblePeak,
  extremes,
  formatPercent,
  formatValue,
  gapsText,
  housingDescription,
  housingFigures,
  housingProvincePath,
  housingProvinces,
  housingTitle,
  yearChangeText,
} from "./vivienda";

const data = JSON.parse(readFileSync("public/data/vivienda.json", "utf8")) as HousingValues;
/** The same data up to a quarter, so that the figures of the tests don't move with each update. */
const until = (quarter: string): HousingValues => {
  const end = data.quarters.indexOf(quarter) + 1;
  return {
    ...data,
    quarters: data.quarters.slice(0, end),
    spain: data.spain.slice(0, end),
    provinces: Object.fromEntries(Object.entries(data.provinces).map(([code, values]) => [code, values.slice(0, end)])),
  };
};
const spring = until("2026-Q2");

describe("formats", () => {
  it("round to euros and give one decimal of the change", () => {
    expect(formatValue(2355.4)).toBe("2355 €/m²");
    expect(formatPercent(12.54)).toBe("+12,5 %");
    expect(formatPercent(-0.44)).toBe("−0,4 %");
    expect(formatPercent(-0.01)).toBe("0,0 %");
    expect(yearChangeText(12.54)).toBe("un 12,5 % más que un año antes");
    expect(yearChangeText(-3)).toBe("un 3,0 % menos que un año antes");
    expect(yearChangeText(0.01)).toBe("lo mismo que un año antes");
  });
});

describe("housingFigures", () => {
  it("gives the same yearly change as the Ministry's own table", () => {
    // «Variación anual» of the XLS, second quarter of 2026.
    const change = (code?: string) => formatPercent(housingFigures(code ? spring.provinces[code] : spring.spain).change!);
    expect(change()).toBe("+12,5 %");
    expect(change("28")).toBe("+12,6 %");
    expect(change("21")).toBe("+15,9 %");
    expect(change("51")).toBe("+6,5 %");
    expect(change("01")).toBe("+7,7 %");
  });

  it("keeps a gap as a gap, never as a zero", () => {
    // Teruel had no figure in the third quarter of 2012 («n.r» in the XLS).
    const teruel = housingProvinces(until("2012-Q3")).find((p) => p.name === "Teruel")!;
    expect(teruel).toMatchObject({ value: null, yearAgo: null, change: null, againstSpain: null });
    // And a year later there is a value but nothing to compare it with.
    expect(housingFigures(until("2013-Q3").provinces["44"])).toMatchObject({ yearAgo: null, change: null });
  });
});

describe("housingProvinces and extremes", () => {
  it("has the 52, and finds the most and the least expensive", () => {
    const provinces = housingProvinces(spring);
    expect(provinces).toHaveLength(52);
    const [cheapest, dearest] = extremes(provinces, "value")!;
    expect(dearest.name).toBe("Madrid");
    expect(cheapest.value).toBe(Math.min(...provinces.map((p) => p.value!)));
  });

  it("leaves out the provinces without a figure", () => {
    expect(extremes(housingProvinces(until("2012-Q3")), "value")![0].value).not.toBeNull();
  });
});

describe("bubblePeak", () => {
  it("is the highest value before the crisis of 2008, whatever came later", () => {
    expect(bubblePeak(data, data.spain)).toEqual({ quarter: "2008-Q1", value: 2101.4 });
  });
});

describe("gapsText", () => {
  it("says where a series starts and which quarters are missing", () => {
    expect(gapsText(spring, spring.spain)).toBeNull();
    expect(gapsText(spring, spring.provinces["28"])).toBeNull();
    expect(gapsText(spring, spring.provinces["51"])).toBe("La serie empieza en el primer trimestre de 2004.");
    expect(gapsText(spring, spring.provinces["52"])).toBe(
      "La serie empieza en el primer trimestre de 2004. No hay dato de T3 2013: no había tasaciones suficientes.",
    );
    expect(gapsText(spring, spring.provinces["16"])).toBe("No hay dato de T2 2012 y T3 2012: no había tasaciones suficientes.");
  });
});

describe("title, description and links", () => {
  it("say the value, the quarter and the change", () => {
    expect(housingTitle(spring)).toBe("Valor de la vivienda por provincias: 2355 €/m²");
    expect(housingDescription(spring)).toBe(
      "El metro cuadrado de vivienda se tasó en 2355 € de media en el segundo trimestre de 2026, un 12,5 % más que un año antes. Por provincias, desde 1995.",
    );
    expect(housingDescription(data).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(housingDescription(undefined)).toMatch(/desde 1995\.$/);
  });

  it("open the page with a province", () => {
    expect(housingProvincePath("A Coruña")).toBe("/vivienda?provincia=a-coruna");
  });
});
