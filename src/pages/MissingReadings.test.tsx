import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { MissingReadings } from "@/components/embalses/MissingReadings";
import type { MissingReservoir } from "@/lib/api/embalses";
import { reservoirsQuery } from "@/lib/queries";
import { linkPreviews } from "@/lib/linkPreviews";
import { readFileSync } from "node:fs";
import { Route, Routes } from "react-router-dom";
import EmbalsePage from "./EmbalsePage";
import CuencaPage from "./CuencaPage";

const missing: MissingReservoir = {
  id: 1, slug: "ausente", name: "Ausente", basin: "Tajo", use: "supply", capacity: 100, lastReported: "2026-12-01",
};
const snapshot = {
  ...JSON.parse(readFileSync("public/data/embalses.json", "utf8")),
  missingReservoirs: [missing],
};

function html(path: string, input = snapshot) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(reservoirsQuery.queryKey, input);
  return renderToStaticMarkup(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[path]}><Routes>
      <Route path="/embalses/:slug" element={<EmbalsePage />} />
      <Route path="/embalses/cuenca/:slug" element={<CuencaPage />} />
    </Routes></MemoryRouter>
  </QueryClientProvider>);
}

describe("lecturas ausentes en el HTML", () => {
  it("conserva la ficha sin convertir la ausencia en 0 % ni en variaciones", () => {
    const markup = html("/embalses/ausente");
    expect(markup).toContain("sin dato esta semana");
    expect(markup).toContain("No significa que esté vacío");
    expect(markup).toContain("1 de diciembre de 2026");
    expect(markup).toContain("Ministerio para la Transición");
    expect(markup).not.toContain("está al");
    expect(markup).not.toContain("hm³ ahora");
    expect(markup).not.toContain("GWh");
    expect(markup).not.toContain("en una semana");
  });

  it("avisa en la cuenca y enlaza la ficha", () => {
    const markup = html("/embalses/cuenca/tajo");
    expect(markup).toContain("Sin dato esta semana");
    expect(markup).toContain('href="/embalses/ausente"');
    expect(markup).toContain("cuentan solo los embalses con lectura");
  });

  it("no añade avisos a un boletín completo", () => {
    expect(renderToStaticMarkup(<MissingReadings date={snapshot.date} />)).toBe("");
  });

  it("incluye fichas ausentes en las vistas previas sin porcentaje ficticio", () => {
    expect(linkPreviews(snapshot).find((p) => p.path === "embalses/ausente")?.title).toBe("Embalse de Ausente: sin dato esta semana");
  });

  it("conserva también una cuenca entera sin lecturas, sin un total de cero", () => {
    const input = { ...snapshot, reservoirs: snapshot.reservoirs.filter((r: { basin: string }) => r.basin !== "Tajo") };
    const markup = html("/embalses/cuenca/tajo", input);
    expect(markup).toContain("Tajo: sin dato esta semana");
    expect(markup).not.toContain("están al");
    expect(markup).not.toContain("0 %");
    expect(linkPreviews(input).filter((p) => p.path === "embalses/cuenca/tajo")).toHaveLength(1);
  });
});
