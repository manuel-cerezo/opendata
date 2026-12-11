import { describe, expect, it } from "vitest";
import { changeText, formatPercentChange, lastingText, monthText, percentChange, weekText } from "./hidraulica";

describe("percentChange", () => {
  it("compara con la referencia, si la hay", () => {
    expect(percentChange(894.6, 583.4)).toBe(53);
    expect(percentChange(450, 500)).toBe(-10);
    expect(percentChange(450, null)).toBeNull();
    expect(percentChange(450, 0)).toBeNull();
  });
});

describe("changeText y formatPercentChange", () => {
  it("dicen más, menos o casi lo mismo", () => {
    expect(changeText(53)).toBe("un 53 % más que");
    expect(changeText(-12)).toBe("un 12 % menos que");
    expect(changeText(2)).toBe("casi lo mismo que");
    expect(formatPercentChange(53)).toBe("+53 %");
    expect(formatPercentChange(-12)).toBe("−12 %");
    expect(formatPercentChange(-1)).toBe("igual");
  });
});

describe("lastingText", () => {
  it("cuenta en semanas, meses o años", () => {
    expect(lastingText(300, 900)).toBe("menos de una semana");
    expect(lastingText(1000, 900)).toBe("una semana");
    expect(lastingText(9860, 894.6)).toBe("unas 11 semanas");
    expect(lastingText(9860, 500)).toBe("unos 5 meses");
    expect(lastingText(40_000, 300)).toBe("unos 3 años");
  });
});

describe("weekText y monthText", () => {
  it("escriben las fechas en castellano", () => {
    expect(weekText("2026-11-30", "2026-12-06")).toBe("del 30 de noviembre al 6 de diciembre");
    expect(weekText("2026-12-07", "2026-12-13")).toBe("del 7 al 13 de diciembre");
    expect(monthText("2026-11")).toBe("noviembre de 2026");
  });
});
