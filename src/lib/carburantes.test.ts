import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { FuelAverages, FuelPrices } from "./api/carburantes";
import {
  centsText,
  extremes,
  formatCents,
  formatPrice,
  fuelProvinceDescription,
  fuelProvincePath,
  fuelProvinces,
  fuelProvinceTitle,
  fuelRampClass,
  fuelSpainDescription,
  fuelSpainTitle,
} from "./carburantes";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";
import { provincePath } from "./provincias";
import { fullTitle } from "./useDocumentMeta";

const data: FuelPrices = JSON.parse(readFileSync("public/data/carburantes.json", "utf8"));
const provinces = fuelProvinces(data);

const prices = (g95: number | null, goa: number | null): FuelAverages => ({ g95, goa, g95Stations: 290, goaStations: 294 });

describe("formatPrice", () => {
  it("writes three decimals, as on the poles", () => {
    expect(formatPrice(1.4)).toBe("1,400");
    expect(formatPrice(1.4189)).toBe("1,419");
  });
});

describe("centsText and formatCents", () => {
  it("says how many cents more or less", () => {
    expect(centsText(1.461, 1.44)).toBe("2,1 céntimos más que");
    expect(centsText(1.436, 1.44)).toBe("0,4 céntimos menos que");
    expect(centsText(1.45, 1.44)).toBe("1,0 céntimos más que");
    expect(formatCents(1.461, 1.44)).toBe("+2,1");
    expect(formatCents(1.436, 1.44)).toBe("−0,4");
  });

  it("calls the same what differs by less than half a tenth of a cent", () => {
    expect(centsText(1.4404, 1.44)).toBe("lo mismo que");
    expect(formatCents(1.4404, 1.44)).toBe("=");
  });
});

describe("fuelRampClass", () => {
  it("goes from the lightest, cheapest, to the darkest", () => {
    expect(fuelRampClass(1.3, 1.44)).toBe(1);
    expect(fuelRampClass(1.41, 1.44)).toBe(2);
    expect(fuelRampClass(1.44, 1.44)).toBe(3);
    expect(fuelRampClass(1.465, 1.44)).toBe(4);
    expect(fuelRampClass(1.5, 1.44)).toBe(5);
  });
});

describe("fuelProvinces", () => {
  it("has the 52 provinces, in alphabetical order, each with its own address", () => {
    expect(provinces).toHaveLength(52);
    const names = provinces.map((p) => p.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "es")));
    expect(new Set(provinces.map((p) => p.slug)).size).toBe(52);
  });

  it("uses the same slug as the page of the reservoirs of the province", () => {
    expect(fuelProvincePath("Cádiz")).toBe("/carburantes/cadiz");
    expect(fuelProvincePath("Santa Cruz de Tenerife")).toBe("/carburantes/santa-cruz-de-tenerife");
    for (const p of provinces) expect(provincePath(p.name)).toBe(`/embalses/provincia/${p.slug}`);
  });

  it("has a price of each fuel in every province", () => {
    for (const p of provinces) {
      expect(p.prices.g95, p.name).toBeGreaterThan(0.8);
      expect(p.prices.goa, p.name).toBeGreaterThan(0.8);
    }
  });
});

describe("extremes", () => {
  it("finds the cheapest and the dearest province", () => {
    const list = [
      { code: "11", name: "Cádiz", slug: "cadiz", prices: prices(1.42, 1.6) },
      { code: "28", name: "Madrid", slug: "madrid", prices: prices(1.45, 1.62) },
      { code: "38", name: "Santa Cruz de Tenerife", slug: "santa-cruz-de-tenerife", prices: prices(1.2, null) },
    ];
    expect(extremes(list, "g95")).toMatchObject({ cheapest: { code: "38" }, dearest: { code: "28" } });
    expect(extremes(list, "goa")).toMatchObject({ cheapest: { code: "11" }, dearest: { code: "28" } });
    expect(extremes([], "goa")).toBeNull();
  });
});

describe("titles and descriptions", () => {
  it("say the province, the day and the price, for «precio gasolina Cádiz hoy»", () => {
    expect(fuelProvinceTitle("Cádiz", prices(1.419, 1.617), "2026-12-17")).toBe("Precio de la gasolina en Cádiz hoy (17/12): 1,419 €/l");
    expect(fuelProvinceDescription("Cádiz", prices(1.419, 1.617), "2026-12-17")).toBe(
      "La gasolina 95 cuesta de media 1,419 €/l en Cádiz y el diésel, 1,617 €/l, el 17 de diciembre de 2026. Las gasolineras más baratas y cómo ha cambiado el precio.",
    );
  });

  it("fit in what Google shows, for every province", () => {
    for (const p of provinces) {
      const title = fuelProvinceTitle(p.name, p.prices, data.date);
      expect(fullTitle(title).length, title).toBeLessThan(MAX_TITLE);
      expect(title, p.name).toContain(p.name);
      expect(fuelProvinceDescription(p.name, p.prices, data.date).length, p.name).toBeLessThanOrEqual(MAX_DESCRIPTION);
    }
    expect(fullTitle(fuelSpainTitle(data.date)).length).toBeLessThan(MAX_TITLE);
    expect(fuelSpainDescription(data).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });
});
