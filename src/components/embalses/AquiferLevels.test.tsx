import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { CanaryWater, LevelPoint } from "@/lib/api/aguaCanarias";
import { depthExample, formatChange, formatLevel, levelChange, levelSummary } from "@/lib/aquiferLevels";
import { ISLAND_ZONES, islandBySlug } from "@/lib/islands";
import { canaryWaterQuery } from "@/lib/queries";
import { AquiferLevels } from "./AquiferLevels";

/** The figures of the report of 2023: they stay here when the published file moves on. */
const years = ["2018-19", "2019-20", "2020-21", "2021-22", "2022-23"];
const paja: LevelPoint = { code: "1240029", name: "Rodeo de la Paja", ground: 665, values: [292.44, 290.9, 288.53, 288.78, 288.73] };
const canada: LevelPoint = { code: "1240006", name: "La Cañada", ground: 795, values: [300.14, 298.6, 299.5, 298.8, null] };
const majua: LevelPoint = { code: "1240035", name: "Montaña Majúa", ground: 2264, values: [1816.2, 1815.8, 1815.3, 1814.9, 1814.5] };
const points = [paja, canada, majua];
const data: CanaryWater = {
  source: "Ministerio para la Transición Ecológica y el Reto Demográfico",
  url: "https://www.miteco.gob.es/seguimientoplanes.html",
  report: 2023,
  draft: true,
  updated: "2025-12-11",
  unit: "hm³",
  levelUnit: "metros sobre el nivel del mar",
  years,
  islands: { tenerife: { sheet: "https://www.miteco.gob.es/ficha.pdf", desalinated: [], reclaimed: [] } },
  levels: { tenerife: points },
};

function html(slug: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(canaryWaterQuery.queryKey, data);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AquiferLevels zone={islandBySlug(slug)!} />
    </QueryClientProvider>,
  );
}

describe("levels", () => {
  it("writes them with one decimal and the thousands apart", () => {
    expect(formatLevel(1816.2)).toBe("1.816,2");
    expect(formatLevel(288.73)).toBe("288,7");
    expect([-3.7, 0, 1.25].map(formatChange)).toEqual(["−3,7", "0,0", "+1,3"]);
  });

  it("compares the first and the last year only when both are there", () => {
    expect(levelChange(paja)).toBe(-3.7);
    expect(levelChange(canada)).toBeNull();
  });

  it("names each point and never averages them", () => {
    expect(levelSummary(points, years)).toBe(
      "Entre 2018-19 y 2022-23, el agua bajó 3,7 metros en Rodeo de la Paja y 1,7 metros en Montaña Majúa. De La Cañada no hay dato de 2022-23, así que no se puede comparar.",
    );
    const up = { ...majua, values: [1, 1, 1, 1, 3] };
    expect(levelSummary([paja, up], years)).toBe("Entre 2018-19 y 2022-23, el agua bajó 3,7 metros en Rodeo de la Paja; subió 2,0 metros en Montaña Majúa.");
  });

  it("explains the height with the depth of the water", () => {
    expect(depthExample(points)).toContain("En Montaña Majúa, por ejemplo, el terreno está a 2.264 metros de altitud y el agua, a unos 1.815: hay que bajar unos 450 metros");
  });
});

describe("AquiferLevels", () => {
  it("shows every year, the gap, the doubt and the source in the HTML", () => {
    const markup = html("tenerife");
    for (const text of ["en 3 puntos", "2018-19", "1.814,5", "−3,7", "puntos sueltos", "daba 295 metros", "(avance)", "11 de diciembre de 2025", 'href="https://www.miteco.gob.es/ficha.pdf"']) {
      expect(markup).toContain(text);
    }
    // The year without a figure and the change that needs it.
    expect(markup.match(/Sin dato/g)).toHaveLength(2);
  });

  it("stays out of the other islands and cities", () => {
    for (const z of ISLAND_ZONES.filter((z) => z.slug !== "tenerife")) expect(html(z.slug)).toBe("");
  });
});
