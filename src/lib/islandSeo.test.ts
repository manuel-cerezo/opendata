import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { islandDescription } from "./islandSeo";
import { ISLAND_ZONES, islandBySlug, islandSeoTitle, islandSummary } from "./islands";
import { MAX_DESCRIPTION } from "./pagesSeo";

const readJson = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const data = { rain: readJson("lluvia-acumulada.json"), balearic: readJson("baleares.json"), tenerife: readJson("captaciones-tenerife.json") };
const zone = (slug: string) => islandBySlug(slug)!;

describe("islandSeoTitle", () => {
  it("starts with what is searched", () => {
    expect(islandSeoTitle(zone("tenerife"))).toBe("Embalses y agua de Tenerife");
    expect(islandSeoTitle(zone("islas-baleares"))).toBe("Embalses y agua de las Islas Baleares");
  });
});

describe("islandDescription", () => {
  it("gives the reserves of Baleares with their month", () => {
    expect(islandDescription(zone("islas-baleares"), data)).toBe(
      "Las reservas de agua de las Islas Baleares estaban al 37 % en octubre de 2026. De dónde sale su agua y quién publica sus reservas.",
    );
  });

  it("gives the water of the galleries and wells of Tenerife", () => {
    expect(islandDescription(zone("tenerife"), data)).toMatch(/^En 2022, las 509 galerías y los 140 pozos .* De dónde sale su agua\.$/);
  });

  it("gives the rain of the gauge of the island, or of the city", () => {
    expect(islandDescription(zone("ceuta"), data)).toMatch(/^Desde el 1 de octubre han caído \d+ l\/m² en Ceuta, /);
    expect(islandDescription(zone("gran-canaria"), data)).toContain("en el aeropuerto de Las Palmas de Gran Canaria");
  });

  it("doesn't pass the Canary average as the rain of an island without a gauge", () => {
    expect(islandDescription(zone("la-palma"), data)).toBe(islandSummary(zone("la-palma")));
  });

  it("keeps the text of the page without data", () => {
    expect(islandDescription(zone("tenerife"))).toBe(islandSummary(zone("tenerife")));
  });

  it("stays around the 150 characters that Google shows", () => {
    for (const island of ISLAND_ZONES) {
      expect(islandDescription(island, data).length, island.name).toBeLessThanOrEqual(MAX_DESCRIPTION);
    }
  });
});
