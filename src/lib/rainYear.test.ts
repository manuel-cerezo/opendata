import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RainYear } from "./api/rainYear";
import { ISLAND_ZONES } from "./islands";
import {
  comparedWithNormal,
  formatLitres,
  islandRain,
  rainOfBasin,
  rainWhere,
  rainYearText,
  sinceText,
  stationOfIsland,
  stationPlace,
  zoneOfBasin,
} from "./rainYear";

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

const island = (name: string) => ISLAND_ZONES.find((zone) => zone.name === name)!;
const real: RainYear = JSON.parse(readFileSync("public/data/lluvia-acumulada.json", "utf8"));

describe("stationOfIsland", () => {
  // The coast warning assumes these gauges: if the bulletin changes them, review it.
  it("encuentra por su nombre la estación de cada isla en los datos publicados", () => {
    const found = Object.fromEntries(
      ISLAND_ZONES.filter((zone) => zone.group === "canarias").map((zone) => [zone.name, stationOfIsland(real, zone)?.name ?? null]),
    );
    expect(found).toEqual({
      Lanzarote: "Lanzarote (aeropuerto)",
      Fuerteventura: "Fuerteventura (aeropuerto)",
      "Gran Canaria": "Las Palmas de Gran Canaria (aeropuerto)",
      Tenerife: "Santa Cruz de Tenerife",
      "La Gomera": null,
      "La Palma": null,
      "El Hierro": null,
    });
    expect(real.stations.filter((s) => s.zone === "Islas Canarias")).toHaveLength(4);
  });

  it("no confunde La Palma con Las Palmas ni busca fuera de Canarias", () => {
    const only = { ...real, stations: [{ id: 1, name: "Las Palmas de Gran Canaria", zone: "Islas Canarias", rain: 1, normal: 1, years: 31 }] };
    expect(stationOfIsland(only, island("La Palma"))).toBeUndefined();
    expect(stationOfIsland(only, island("Gran Canaria"))?.id).toBe(1);
    expect(stationOfIsland(real, island("Islas Baleares"))).toBeUndefined();
  });

  it("nombra el lugar de la estación", () => {
    expect(stationPlace("Lanzarote (aeropuerto)")).toBe("el aeropuerto de Lanzarote");
    expect(stationPlace("Santa Cruz de Tenerife")).toBe("Santa Cruz de Tenerife");
  });
});

describe("islandRain", () => {
  // From the published file: its figures change with every bulletin.
  const canary = real.zones.find((z) => z.zone === "Islas Canarias")!;

  it("Tenerife da su estación y deja Canarias como contexto", () => {
    const rain = islandRain(real, island("Tenerife"))!;
    expect(rainYearText(real, rain.figure, rain.where)).toContain("en Santa Cruz de Tenerife");
    expect(rain.figure.rain).toBe(real.stations.find((s) => s.name === "Santa Cruz de Tenerife")!.rain);
    expect(rain.caveat).toContain("ni en las cumbres");
    expect(rain.context).toContain(`En el conjunto de Canarias han caído ${formatLitres(canary.rain!)}, `);
    expect(rain.stations.map((s) => s.name)).toEqual(["Santa Cruz de Tenerife"]);
  });

  it("La Palma sigue con la media de Canarias y lo dice", () => {
    const rain = islandRain(real, island("La Palma"))!;
    expect(rain.figure.rain).toBe(canary.rain);
    expect(rain.where).toBe("en Canarias");
    expect(rain.caveat).toMatch(/^La Palma no tiene estación en el boletín/);
    expect(rain.context).toBeNull();
  });

  it("Baleares y las ciudades siguen con su zona", () => {
    expect(islandRain(real, island("Ceuta"))?.where).toBe("en Ceuta");
    expect(islandRain(real, island("Islas Baleares"))?.caveat).toBeNull();
  });
});
