import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { Scarcity, ScarcityUnit } from "@/lib/api/escasez";
import { districtShort, scarcitySummary, sinceText } from "@/lib/escasez";
import { ISLAND_ZONES } from "@/lib/islands";
import { scarcityQuery } from "@/lib/queries";
import { WaterScarcity } from "./WaterScarcity";

const months = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10"];

function unit(code: string, name: string, index: number, scenarios: ScarcityUnit["scenarios"]): ScarcityUnit {
  const keys = ["normalidad", "prealerta", "alerta", "emergencia"] as const;
  return { code, name, index, scenario: keys[scenarios.at(-1)!], history: new Array(12).fill(index), scenarios };
}

const N = new Array(12).fill(0) as ScarcityUnit["scenarios"];

const data: Scarcity = {
  date: "2026-10-31",
  report: "2026-11",
  updated: "2026-12-01",
  source: {
    page: "https://www.miteco.gob.es/es/agua/temas/observatorio-nacional-de-la-sequia/informes-mapas-seguimiento.html",
    report: "https://www.miteco.gob.es/informe.pdf",
    annex: "https://www.miteco.gob.es/anexo3.pdf",
  },
  months,
  count: { normalidad: 5, prealerta: 1, alerta: 1, emergencia: 1 },
  districts: [
    {
      code: "ES020",
      name: "Duero",
      units: [
        unit("ES020_01", "Támega-Manzanas", 0.06, [1, 1, 0, 0, 0, 0, 0, 0, 0, 3, 3, 3]),
        unit("ES020_02", "Tera", 0.53, N),
        unit("ES020_06", "Pisuerga", 0.59, N),
        unit("ES020_08", "Alto Duero", 0.63, N),
        unit("ES020_1201", "Alto Tormes", 0.29, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]),
        unit("ES020_0302", "Órbigo", 0.48, [0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1]),
      ],
    },
    { code: "ES150", name: "Ceuta", units: [unit("ES150_01", "Abastecimiento a Ceuta", 1, N)] },
    { code: "ES160", name: "Melilla", units: [unit("ES160_01", "Abastecimiento de Melilla", 0.5, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])] },
  ],
};

function html(props: Parameters<typeof WaterScarcity>[0], snapshot: Scarcity | null = data) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  if (snapshot) client.setQueryData(scarcityQuery.queryKey, snapshot);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <WaterScarcity {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("WaterScarcity", () => {
  it("en Embalses, cada demarcación con todas sus zonas en el HTML", () => {
    const markup = html({});
    expect(markup).toContain("Escasez de agua");
    expect(markup).toContain("Situación a 31 de octubre de 2026");
    expect(markup).toContain("de las 8 zonas, 1 estaba en emergencia y 1 en alerta");
    expect(markup).toContain("Támega-Manzanas");
    expect(markup).toContain("Abastecimiento de Melilla");
    expect(markup).toContain('href="/embalses/cuenca/duero"');
    expect(markup).toContain("Los embalses del Duero");
    expect(markup).toContain('href="/embalses/cuenca/ceuta"');
    expect(markup).toContain("informe de seguimiento de noviembre de 2026");
    expect(markup).toContain('href="https://www.miteco.gob.es/anexo3.pdf"');
  });

  it("en una cuenca, las zonas peores primero y las normales plegadas", () => {
    const markup = html({ basin: "Duero" });
    expect(markup).toContain("de sus 6 zonas, 1 estaba en emergencia, 1 en alerta y 1 en prealerta. Las demás, en normalidad.");
    expect(markup.indexOf("Támega-Manzanas")).toBeLessThan(markup.indexOf("Alto Tormes"));
    expect(markup.indexOf("Alto Tormes")).toBeLessThan(markup.indexOf("Órbigo"));
    expect(markup).toContain("Y 3 zonas en normalidad");
    expect(markup.indexOf("Y 3 zonas en normalidad")).toBeLessThan(markup.indexOf("Pisuerga"));
    expect(markup).not.toContain("Abastecimiento a Ceuta");
  });

  it("Ceuta y Melilla tienen la suya; las demás islas y las cuencas de las comunidades, no", () => {
    const zone = (slug: string) => ISLAND_ZONES.find((z) => z.slug === slug)!;
    expect(html({ island: zone("melilla") })).toContain("A 31 de octubre de 2026, Melilla estaba en prealerta.");
    expect(html({ island: zone("tenerife") })).toBe("");
    expect(html({ basin: "Galicia Costa" })).toBe("");
  });

  it("sin fichero no sale nada", () => {
    expect(html({}, null)).toBe("");
  });
});

describe("textos de la escasez", () => {
  it("dice desde cuándo está cada zona en su escenario", () => {
    expect(sinceText(data.districts[0].units[0], months)).toBe("desde agosto");
    expect(sinceText(data.districts[0].units[4], months)).toBe("desde octubre");
    expect(sinceText(data.districts[0].units[1], months)).toBe("todo el año");
  });

  it("resume el país y cada demarcación", () => {
    expect(scarcitySummary(data)).toBe(
      "A 31 de octubre de 2026, de las 8 zonas, 1 estaba en emergencia y 1 en alerta. De las demás, 2 estaban en prealerta y 4, en normalidad.",
    );
    expect(districtShort(data.districts[0])).toBe("1 en emergencia y 1 en alerta");
    expect(districtShort(data.districts[1])).toBe("En normalidad");
    expect(districtShort(data.districts[2])).toBe("1 en prealerta");
  });
});
