import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { Electricity } from "@/lib/api/electricidad";
import { formatShare } from "@/lib/electricidad";
import { formatVolume } from "@/lib/embalses";
import { electricityQuery } from "@/lib/queries";
import ElectricidadPage from "./ElectricidadPage";

const data: Electricity = JSON.parse(readFileSync("public/data/electricidad.json", "utf8"));

// As prerender.tsx draws it, with the file already in place.
function html() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(electricityQuery.queryKey, data);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/electricidad"]}>
        <ElectricidadPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("the page of the electricity", () => {
  it("has the last week, source by source, against a year ago and the normal, with the source and its date", () => {
    const markup = html();
    const week = data.weeks.at(-1)!;
    expect(markup).toMatch(/<h1[^>]*>De dónde sale la electricidad<\/h1>/);
    expect(markup).toContain(formatShare(week.renewable));
    expect(markup).toContain(formatVolume(week.demand));
    for (const label of ["Eólica", "Solar", "Hidráulica", "Nuclear", "Ciclo combinado (gas)", "Carbón y otras"]) {
      expect(markup).toContain(label);
    }
    expect(markup).toContain(formatVolume(week.mix.eolica));
    expect(markup).toContain(formatVolume(data.lastYear.mix.eolica));
    expect(markup).toContain(formatVolume(data.normal.mix.eolica));
    expect(markup).toContain("Red Eléctrica");
    expect(markup).toContain("Fuente de la información y de los datos");
    expect(markup).toContain("Fecha de la última actualización de los datos");
    expect(markup).toContain("Fuente: Red Eléctrica (REData)");
  });
});
