import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addDays } from "@/constants/oliveOil";
import type { OliveOilPrices } from "./api/aceite";
import { PERIODS, changeText, extremes, formatPrice, gapWeeks, oilDescription, oilFigures, oilMarkets, oilTitle, oilWeeks, weekText } from "./aceite";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";

const published: OliveOilPrices = JSON.parse(readFileSync("public/data/aceite.json", "utf8"));

/** 60 weeks at 300 €/100 kg, with whatever `change` says by index. */
function sample(change: Record<number, number | null> = {}): OliveOilPrices {
  const weeks = Array.from({ length: 60 }, (_, i) => addDays("2025-01-06", 7 * i));
  const extra = weeks.map((_, i) => (i in change ? change[i] : 300));
  const none = { extra: null, virgin: null, lampante: null };
  return {
    ...published,
    weeks,
    spain: { extra, virgin: weeks.map(() => 280), lampante: weeks.map(() => 260) },
    markets: { ES616: { ...none, extra: { week: weeks[59], price: 301 } }, ES514: none, ES431: { ...none, virgin: { week: weeks[55], price: 290 } } },
  };
}

describe("the price of olive oil", () => {
  it("turns the euros per 100 kg of the source into euros per kilo", () => {
    expect(formatPrice(300.12)).toBe("3,00 €/kg");
    expect(formatPrice(903.41)).toBe("9,03 €/kg");
  });

  it("compares the last week with the one before and with 52 weeks earlier", () => {
    const figures = oilFigures(sample({ 7: 600, 58: 240 }), "extra");
    expect(figures).toEqual({ price: 300, weekChange: 25, yearChange: -50 });
    expect(changeText(25, "la semana anterior")).toBe("un 25,0 % más que la semana anterior");
    expect(changeText(-50, "un año antes")).toBe("un 50,0 % menos que un año antes");
    expect(changeText(0.04, "un año antes")).toBe("lo mismo que un año antes");
  });

  it("doesn't compare with a missing week, nor looks for the nearest one", () => {
    const data = sample({ 7: null, 58: null });
    expect(oilFigures(data, "extra")).toEqual({ price: 300, weekChange: null, yearChange: null });
    expect(gapWeeks(data)).toEqual([data.weeks[7], data.weeks[58]]);
  });

  it("finds the dearest and the cheapest week, without the gaps", () => {
    const data = sample({ 3: null, 10: 900, 20: 150 });
    expect(extremes(data, "extra")).toEqual({ low: { week: data.weeks[20], price: 150 }, high: { week: data.weeks[10], price: 900 } });
  });

  it("cuts the series for each period, ending in the last week", () => {
    for (const { weeks } of PERIODS) {
      const shown = oilWeeks(published, weeks);
      expect(shown).toHaveLength(weeks ?? published.weeks.length);
      expect(shown.at(-1)!.week).toBe(published.weeks.at(-1));
      expect(shown.at(-1)!.extra).toBe(published.spain.extra.at(-1));
    }
  });

  it("lists only the markets with some price", () => {
    expect(oilMarkets(sample()).map((m) => m.name)).toEqual(["Badajoz", "Jaén"]);
  });

  it("says in the description that it isn't the price of the shop, and fits in Google", () => {
    expect(oilTitle.length).toBeLessThanOrEqual(MAX_TITLE);
    // Every week of a year: the text is longer when it spans two months or two years.
    for (let i = 0; i < 60; i++) {
      const data = sample();
      const text = oilDescription({ ...data, weeks: data.weeks.map((w) => addDays(w, 7 * i)) });
      expect(text.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
      expect(text).toMatch(/no en la tienda|no el del supermercado/);
    }
    expect(oilDescription(undefined).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(weekText("2026-12-14")).toBe("del 14 al 20 de diciembre de 2026");
  });
});
