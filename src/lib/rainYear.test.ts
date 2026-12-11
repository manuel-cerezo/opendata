import { describe, expect, it } from "vitest";
import type { RainYear } from "./api/rainYear";
import { comparedWithNormal, formatLitres, rainOfBasin, rainWhere, rainYearText, sinceText, zoneOfBasin } from "./rainYear";

const figure = (rain: number | null, normal: number | null) => ({ rain, normal, stations: 3, of: 3 });

const data: RainYear = {
  date: "2026-12-08",
  start: "2026-10-01",
  weeks: 10,
  since: 1995,
  peninsula: figure(173.6, 164.5),
  zones: [
    { zone: "Cantábrico", ...figure(199.7, 281.1) },
    { zone: "Miño - Sil", ...figure(207.5, 215.8) },
  ],
  stations: [],
};

describe("zoneOfBasin", () => {
  it("lleva cada cuenca a su zona del boletín de lluvia", () => {
    expect(zoneOfBasin("Cantábrico Oriental")).toBe("Cantábrico");
    expect(zoneOfBasin("Tinto, Odiel y Piedras")).toBe("Cuenca Atlántica Andaluza");
    expect(zoneOfBasin("Duero")).toBe("Duero");
    expect(rainOfBasin(data, "Miño-Sil")?.rain).toBe(207.5);
  });
});

describe("rainWhere", () => {
  it("nombra la cuenca, o la zona si el boletín junta varias", () => {
    expect(rainWhere()).toBe("en la península");
    expect(rainWhere("Duero")).toBe("en la cuenca del Duero");
    expect(rainWhere("Miño-Sil")).toBe("en la cuenca del Miño-Sil");
    expect(rainWhere("Cantábrico Occidental")).toBe("en el Cantábrico");
    expect(rainWhere("Guadalete-Barbate")).toBe("en la Cuenca Atlántica Andaluza");
    expect(rainWhere("Cuenca Mediterránea Andaluza")).toBe("en la Cuenca Mediterránea Andaluza");
    expect(rainWhere("Cuencas Internas de Cataluña")).toBe("en las Cuencas Internas de Cataluña");
    expect(rainWhere("Galicia Costa")).toBe("en Galicia Costa");
  });
});

describe("comparedWithNormal", () => {
  it("dice cuánto más o menos, redondeado", () => {
    expect(comparedWithNormal(80, 100)).toBe("un 20 % menos de lo normal");
    expect(comparedWithNormal(173.6, 164.5)).toBe("un 6 % más de lo normal");
    expect(comparedWithNormal(101, 100)).toBe("lo normal");
    expect(comparedWithNormal(195, 100)).toBe("el doble de lo normal");
    expect(comparedWithNormal(310, 100)).toBe("el triple de lo normal");
    expect(comparedWithNormal(520, 100)).toBe("unas 5 veces lo normal");
  });
});

describe("rainYearText", () => {
  it("da la cifra y la compara con lo normal", () => {
    expect(rainYearText(data, data.peninsula, "en la península")).toBe(
      "Desde el 1 de octubre han caído 174 l/m² en la península, un 6 % más de lo normal para estas fechas (165 l/m²).",
    );
    expect(rainYearText(data, figure(0, 4.2), "en Tenerife")).toBe(
      "Desde el 1 de octubre no ha llovido en Tenerife, y en estas fechas suelen caer 4,2 l/m².",
    );
  });

  it("sin cifra no hay frase", () => {
    expect(rainYearText(data, figure(null, null), "aquí")).toBeNull();
    expect(rainYearText(data, undefined, "aquí")).toBeNull();
  });

  it("pone el año cuando ya es el siguiente", () => {
    expect(sinceText({ start: "2026-10-01", date: "2027-03-02" })).toBe("Desde el 1 de octubre de 2026");
    expect(formatLitres(6.54)).toBe("6,5 l/m²");
  });
});
