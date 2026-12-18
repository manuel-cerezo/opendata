import { describe, expect, it } from "vitest";
import { affiliatesRampClass, changeText, formatChange, formatPeople, monthAndYear, registeredFigures, yearRampClass } from "./unemployment";

describe("formatPeople", () => {
  it("rounds more the larger the figure", () => {
    expect(formatPeople(2_417_941)).toBe("2,42 millones");
    expect(formatPeople(251_696)).toBe("252.000");
    expect(formatPeople(40_470)).toBe("40.500");
    expect(formatPeople(3008)).toBe("3010");
    expect(formatPeople(706)).toBe("710");
    expect(formatPeople(42)).toBe("42");
  });
});

describe("formatChange", () => {
  it("signs the percent, with a real minus, and leaves zero alone", () => {
    expect(formatChange(1.26)).toBe("+1,3 %");
    expect(formatChange(-1.71)).toBe("−1,7 %");
    expect(formatChange(-0.04)).toBe("0,0 %");
  });
});

describe("registeredFigures", () => {
  const months = Array.from({ length: 13 }, (_, i) => `m${i}`);
  const series = [100, ...Array<number>(10).fill(0), 120, 90];

  it("compares the last month with the one before and with a year earlier", () => {
    const figures = registeredFigures(months, series)!;
    expect(figures).toMatchObject({ month: "m12", count: 90, previousMonth: "m11", monthChange: -30, yearChange: -10 });
    expect(figures.monthPercent).toBeCloseTo(-25);
    expect(figures.yearPercent).toBeCloseTo(-10);
  });

  it("needs a year of data, and a series as long as the months", () => {
    expect(registeredFigures(months.slice(1), series.slice(1))).toBeNull();
    expect(registeredFigures(months, series.slice(1))).toBeNull();
    expect(registeredFigures(months, undefined)).toBeNull();
  });
});

describe("changeText", () => {
  it("says how many more or fewer, and the percent", () => {
    expect(changeText(-706, -1.71, "en octubre")).toBe("710 menos que en octubre (−1,7 %)");
    expect(changeText(440, 17.3, "hace un año")).toBe("440 más que hace un año (+17,3 %)");
    expect(changeText(-2, -0.01, "hace un año")).toBe("casi los mismos que hace un año");
  });
});

describe("monthAndYear", () => {
  it("names the month", () => {
    expect(monthAndYear("2026-11")).toBe("noviembre de 2026");
  });
});

describe("yearRampClass", () => {
  it("goes from the largest fall to the largest rise", () => {
    expect(yearRampClass(-15)).toBe(1);
    expect(yearRampClass(-8)).toBe(2);
    expect(yearRampClass(0)).toBe(3);
    expect(yearRampClass(3)).toBe(4);
    expect(yearRampClass(17)).toBe(5);
  });
});

describe("affiliatesRampClass", () => {
  it("goes from the smallest rise to the largest", () => {
    expect(affiliatesRampClass(-2)).toBe(1);
    expect(affiliatesRampClass(0.5)).toBe(1);
    expect(affiliatesRampClass(1.5)).toBe(2);
    expect(affiliatesRampClass(3.6)).toBe(4);
    expect(affiliatesRampClass(9.6)).toBe(5);
  });
});
