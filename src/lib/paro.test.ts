import { describe, expect, it } from "vitest";
import published from "../../public/data/paro-registrado.json";
import publishedRates from "../../public/data/paro-provincias.json";
import publishedAffiliates from "../../public/data/afiliados.json";
import { paroColumns, paroRows } from "@/components/paro/paroColumns";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "./api/paro";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";
import {
  paroProvinceDescription,
  paroProvincePath,
  paroProvinceTitle,
  paroSpainDescription,
  paroSpainTitle,
  registeredSentence,
  unemploymentProvinces,
} from "./paro";
import { registeredFigures } from "./unemployment";
import { fullTitle } from "./useDocumentMeta";

const data = published as RegisteredUnemployment;
const rates = publishedRates as UnemploymentMap;
const affiliates = publishedAffiliates as Affiliates;

/** Thirteen months, from November to November. */
const months = Array.from({ length: 13 }, (_, i) => (i < 2 ? `2025-${11 + i}` : `2026-${String(i - 1).padStart(2, "0")}`));
const flat = (first: number, beforeLast: number, last: number) => [first, ...Array<number>(10).fill(first), beforeLast, last];
const small: RegisteredUnemployment = {
  source: data.source,
  updated: "2026-12-09",
  months,
  spain: flat(2_424_454, 2_422_209, 2_417_941),
  provinces: { "11": flat(100_000, 99_172, 98_201), "42": flat(2565, 3050, 3008), "07": [1, 2] },
};

describe("unemploymentProvinces", () => {
  it("keeps the provinces with a year of data, in alphabetical order, with their rate", () => {
    const provinces = unemploymentProvinces(small, { period: "2026-Q3", spain: 10.18, rates: { "11": 15.37 } });
    expect(provinces.map((p) => [p.name, p.slug, p.rate])).toEqual([
      ["Cádiz", "cadiz", 15.37],
      ["Soria", "soria", null],
    ]);
    expect(provinces[0].figures.count).toBe(98_201);
  });

  it("has the 52 provinces in the published file", () => {
    expect(unemploymentProvinces(data, rates)).toHaveLength(52);
  });

  it("adds the affiliates to the Social Security, when there are a year of them (OD-55)", () => {
    const affiliated: Affiliates = { ...small, spain: flat(21_800_000, 22_600_000, 22_610_000), provinces: { "11": flat(424_000, 443_000, 438_000) } };
    const provinces = unemploymentProvinces(small, undefined, affiliated);
    expect(provinces.map((p) => [p.name, p.affiliates?.count ?? null])).toEqual([
      ["Cádiz", 438_000],
      ["Soria", null],
    ]);
    expect(provinces[0].affiliates!.yearPercent).toBeCloseTo(3.3, 1);
    expect(unemploymentProvinces(small)[0].affiliates).toBeNull();
  });

  it("has the affiliates of the 52 provinces in the published file", () => {
    const provinces = unemploymentProvinces(data, rates, affiliates);
    expect(provinces.filter((p) => p.affiliates)).toHaveLength(52);
    const sum = provinces.reduce((total, p) => total + p.affiliates!.count, 0);
    expect(Math.abs(sum / affiliates.spain.at(-1)! - 1)).toBeLessThan(0.001);
  });
});

describe("paroRows and paroColumns", () => {
  const epa: UnemploymentMap = { period: "2026-Q3", spain: 10.18, rates: { "11": 15.37 } };

  it("add the affiliates only when there are", () => {
    expect(paroColumns("2026-11").map((c) => c.key)).not.toContain("affiliates");
    expect(paroColumns("2026-11", "2026-11").map((c) => c.key).slice(-2)).toEqual(["affiliates", "affiliatesYear"]);
    const affiliated: Affiliates = { ...small, provinces: { "11": flat(424_000, 443_000, 438_000) } };
    const cadiz = paroRows(small, epa, affiliated).find((row) => row.code === "11")!;
    expect(cadiz.affiliates).toBe(438_000);
    expect(cadiz.affiliatesYear).toBeCloseTo(3.3, 1);
    expect(paroRows(small, epa).find((row) => row.code === "11")!.affiliates).toBeNull();
  });
});

describe("paroProvincePath", () => {
  it("uses the slug of the other pages of the province", () => {
    expect(paroProvincePath("A Coruña")).toBe("/paro/a-coruna");
    expect(paroProvincePath("Islas Baleares")).toBe("/paro/islas-baleares");
  });
});

describe("registeredSentence", () => {
  it("tells the month, the people and the changes", () => {
    const figures = registeredFigures(months, small.provinces["11"])!;
    expect(registeredSentence(figures, "Cádiz")).toBe(
      "En noviembre de 2026 había 98.200 personas apuntadas al paro en Cádiz: 970 menos que en octubre (−1,0 %) y 1800 menos que hace un año (−1,8 %).",
    );
    expect(registeredSentence(registeredFigures(months, small.spain)!, "España")).toMatch(/^En noviembre de 2026 había 2,42 millones de personas/);
  });
});

describe("titles and descriptions", () => {
  it("fit in the results of Google, for every province", () => {
    for (const p of unemploymentProvinces(data, rates)) {
      expect(fullTitle(paroProvinceTitle(p.name, p.figures)).length, p.name).toBeLessThan(MAX_TITLE);
      expect(paroProvinceDescription(p.name, p.figures, p.rate).length, p.name).toBeLessThanOrEqual(MAX_DESCRIPTION);
    }
    const spain = registeredFigures(data.months, data.spain)!;
    expect(fullTitle(paroSpainTitle(spain.month)).length).toBeLessThan(MAX_TITLE);
    expect(paroSpainDescription(spain).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });

  it("say the figure and the month", () => {
    const figures = registeredFigures(months, small.provinces["11"])!;
    expect(paroProvinceTitle("Cádiz", figures)).toBe("Paro en Cádiz: 98.200 personas en noviembre de 2026");
    expect(paroProvinceDescription("Cádiz", figures, 15.37)).toBe(
      "Noviembre de 2026: 98.200 personas en el paro registrado en Cádiz, −1,8 % en un año. Tasa de paro de la EPA: 15,4 %. Mes a mes, con datos del SEPE.",
    );
    expect(paroSpainTitle("2026-11")).toBe("Paro registrado por provincias, noviembre de 2026");
  });
});
