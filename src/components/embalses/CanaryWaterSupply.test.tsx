import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { CanaryWater } from "@/lib/api/aguaCanarias";
import { supplyCaveat, supplySummary } from "@/lib/canaryWater";
import { ISLAND_ZONES, islandBySlug } from "@/lib/islands";
import { canaryWaterQuery } from "@/lib/queries";
import { CanaryWaterSupply } from "./CanaryWaterSupply";

/** The figures of the report of 2023: they stay here when the published file moves on. */
const island = (desalinated: (number | null)[], reclaimed: (number | null)[]) => ({ sheet: "https://www.miteco.gob.es/ficha.pdf", desalinated, reclaimed });
const data: CanaryWater = {
  source: "Ministerio para la Transición Ecológica y el Reto Demográfico",
  url: "https://www.miteco.gob.es/seguimientoplanes.html",
  report: 2023,
  draft: true,
  updated: "2025-12-11",
  unit: "hm³",
  levelUnit: "metros sobre el nivel del mar",
  years: ["2018-19", "2019-20", "2020-21", "2021-22", "2022-23"],
  islands: {
    "lanzarote": island([24.09, 24.09, 24.09, 29.77, 29.77], [1.37, 1.37, 1.37, 3.17, 3.17]),
    "gran-canaria": island([78.3, 78.3, 78.3, 78.3, 78.3], [12.7, 12.7, 12.7, null, null]),
    "tenerife": island([39.88, 38.58, 38.14, 39.84, 42.8], [12.74, 12.08, 13.07, 15.26, 15.03]),
    "la-gomera": island([0, 0, 0, 0.58, 0.58], [0.47, 0.47, 0.47, 0, 0]),
    "la-palma": island([null, 0.127, null, 2.17, null], [null, null, null, null, null]),
  },
  levels: {},
};
const zone = (slug: string) => islandBySlug(slug)!;

function html(slug: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(canaryWaterQuery.queryKey, data);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <CanaryWaterSupply zone={zone(slug)} />
    </QueryClientProvider>,
  );
}

describe("supplySummary", () => {
  it("gives the last figures, rounded and with their year", () => {
    expect(supplySummary(zone("lanzarote"), data)).toBe(
      "En el año hidrológico 2022-23, de octubre a septiembre, en Lanzarote se suministraron unos 30 hm³ de agua desalada y unos 3,2 hm³ de agua regenerada.",
    );
  });

  it("never mixes the years of the two figures", () => {
    expect(supplySummary(zone("gran-canaria"), data)).toMatch(/2022-23.*unos 78 hm³ de agua desalada\. De agua regenerada, el último dato es de 2020-21: unos 13 hm³\.$/);
  });

  it("tells a gap from a zero", () => {
    expect(supplySummary(zone("la-palma"), data)).toMatch(/2021-22.*unos 2,2 hm³ de agua desalada\. De 2022-23 no hay dato\. De agua regenerada, el informe no da ninguna cifra\.$/);
    expect(supplySummary(zone("la-gomera"), data)).toMatch(/unos 0,58 hm³ de agua desalada\. De agua regenerada, el informe pone cero\.$/);
  });
});

describe("supplyCaveat", () => {
  it("warns of the figures repeated year after year, and of their jumps", () => {
    expect(supplyCaveat(zone("lanzarote"), data)).toMatch(/son estimaciones.*cambió la estimación/);
    expect(supplyCaveat(zone("gran-canaria"), data)).toMatch(/señal de que son estimaciones y no medidas de cada año\.$/);
    expect(supplyCaveat(zone("tenerife"), data)).toBeNull();
    expect(supplyCaveat(zone("la-palma"), data)).toBeNull();
  });
});

describe("CanaryWaterSupply", () => {
  it("shows every year, the source and its date in the HTML", () => {
    const markup = html("tenerife");
    expect(markup).toContain("Agua desalada y regenerada");
    for (const text of ["2018-19", "2022-23", "42,8", "15,0", "(avance)", "11 de diciembre de 2025", 'href="https://www.miteco.gob.es/ficha.pdf"']) expect(markup).toContain(text);
    expect(markup).not.toContain("Sin dato");
  });

  it("writes the gaps as gaps, and explains the odd figures", () => {
    const palma = html("la-palma");
    expect(palma.match(/Sin dato/g)).toHaveLength(8);
    expect(palma).toContain("Tajogaite");
    expect(html("la-gomera")).toContain("0,65 hm³");
  });

  it("stays out of the pages of the other islands and cities", () => {
    for (const z of ISLAND_ZONES.filter((z) => z.group !== "canarias")) expect(html(z.slug)).toBe("");
  });
});
