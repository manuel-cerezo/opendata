import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { RainYear } from "@/lib/api/rainYear";
import { ISLAND_ZONES } from "@/lib/islands";
import { rainYearQuery } from "@/lib/queries";
import { RainSinceOctober } from "./RainSinceOctober";

const data: RainYear = {
  date: "2026-12-08",
  start: "2026-10-01",
  weeks: 10,
  since: 1995,
  peninsula: { rain: 174, normal: 165, stations: 57, of: 57 },
  zones: [
    { zone: "Islas Canarias", rain: 34, normal: 41, stations: 2, of: 2 },
    { zone: "Islas Baleares", rain: 100, normal: 162, stations: 2, of: 2 },
    { zone: "Ceuta", rain: 133, normal: 159, stations: 1, of: 1 },
    { zone: "Melilla", rain: 46, normal: 112, stations: 1, of: 1 },
  ],
  stations: [
    { id: 1, name: "Santa Cruz de Tenerife", zone: "Islas Canarias", rain: 38, normal: 63, years: 31 },
    { id: 2, name: "Fuerteventura (aeropuerto)", zone: "Islas Canarias", rain: 30, normal: 19, years: 31 },
    { id: 3, name: "Palma de Mallorca", zone: "Islas Baleares", rain: 120, normal: 127, years: 31 },
    { id: 4, name: "Mahón (aeropuerto)", zone: "Islas Baleares", rain: 80, normal: 197, years: 31 },
    { id: 5, name: "Ceuta", zone: "Ceuta", rain: 133, normal: 159, years: 12 },
    { id: 6, name: "Melilla", zone: "Melilla", rain: 46, normal: 112, years: 31 },
  ],
};

function html(snapshot: RainYear | undefined, slug?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (snapshot) client.setQueryData(rainYearQuery.queryKey, snapshot);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <RainSinceOctober island={ISLAND_ZONES.find((zone) => zone.slug === slug)} />
    </QueryClientProvider>,
  );
}

describe("RainSinceOctober fuera de la península", () => {
  it.each(ISLAND_ZONES.filter((zone) => zone.group === "canarias"))(
    "$name muestra Canarias en conjunto, incluso sin estación propia",
    (zone) => {
      const markup = html(data, zone.slug);
      expect(markup).toContain("34 l/m² en Canarias, un 17 % menos");
      expect(markup).toContain("Canarias en conjunto, no por isla");
      expect(markup).toContain("Santa Cruz de Tenerife y Fuerteventura (aeropuerto)");
      expect(markup).toContain("Este año");
      expect(markup).toContain("Lo normal");
      expect(markup).not.toContain(`l/m² en ${zone.name}`);
    },
  );

  it.each([
    ["islas-baleares", "100 l/m² en las Islas Baleares, un 38 % menos", "Palma de Mallorca y Mahón (aeropuerto)"],
    ["ceuta", "133 l/m² en Ceuta, un 16 % menos", "Es la estación de Ceuta."],
    ["melilla", "46 l/m² en Melilla, un 59 % menos", "Es la estación de Melilla."],
  ])("%s muestra su cifra y estaciones en el HTML", (slug, phrase, stations) => {
    const markup = html(data, slug);
    expect(markup).toContain("La lluvia desde octubre");
    expect(markup).toContain(phrase);
    expect(markup).toContain(stations);
    expect(markup).toContain("boletín hidrológico del Ministerio para la Transición Ecológica");
    expect(markup).toContain("datos provisionales hasta el 8 de diciembre de 2026");
    expect(markup).toContain('href="/data/lluvia-acumulada.json"');
  });

  it("Ceuta usa sus 12 años completos y no promete datos desde 1995", () => {
    expect(html(data, "ceuta")).toContain("en los 12 años anteriores con datos completos");
    expect(html(data, "ceuta")).not.toContain("desde 1995");
  });

  it("omite la sección sin fichero, sin zona, sin semanas completas o sin referencia suficiente", () => {
    expect(html(undefined, "ceuta")).toBe("");
    expect(html({ ...data, zones: [] }, "ceuta")).toBe("");
    for (const missing of [{ rain: null }, { normal: null }]) {
      const snapshot = { ...data, zones: data.zones.map((zone) => ({ ...zone, ...missing })) };
      expect(html(snapshot, "ceuta")).toBe("");
    }
  });

  it("la portada conserva exactamente su cifra peninsular aunque cambien las zonas exteriores", () => {
    const mainland = html(data);
    const changed = { ...data, zones: data.zones.map((zone) => ({ ...zone, rain: 9999, normal: 1 })) };
    expect(html(changed)).toBe(mainland);
    expect(mainland).toContain("174 l/m² en la península");
    expect(mainland).toContain("57 estaciones de la península");
  });
});
