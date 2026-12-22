import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { HousingValues } from "@/lib/api/vivienda";
import { periodText } from "@/lib/pagesSeo";
import { housingValuesQuery } from "@/lib/queries";
import { formatValue } from "@/lib/vivienda";
import ViviendaPage from "./ViviendaPage";

const data = JSON.parse(readFileSync("public/data/vivienda.json", "utf8")) as HousingValues;

// As prerender.tsx draws it, with the file already in place.
function html(url: string, values = data) {
  const client = new QueryClient();
  client.setQueryData(housingValuesQuery.queryKey, values);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <ViviendaPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("the page of the value of housing", () => {
  it("has the figure, the 52 provinces, what it measures and the source with its date and license", () => {
    const markup = html("/vivienda");
    expect(markup).toContain(formatValue(data.spain.at(-1)!));
    expect(markup).toContain(periodText(data.quarters.at(-1)!));
    expect(markup.match(/<th scope="row"/g)).toHaveLength(53);
    expect(markup).toContain("Es lo que dicen las tasaciones, no lo que se paga");
    expect(markup).toContain("índice de precios de vivienda del INE");
    expect(markup).toContain("Ministerio de Vivienda y Agenda Urbana");
    expect(markup).toContain("CC BY 4.0");
  });

  it("opens with the province of the address, and says its gaps", () => {
    const markup = html("/vivienda?provincia=teruel");
    expect(markup).toMatch(/Teruel: <strong[^>]*>[\d.]+ €\/m²/);
    expect(markup).toContain("No hay dato de T2 2011, T3 2011, T3 2012 y T4 2012");
    expect(html("/vivienda?provincia=nada")).not.toContain("Frente a la media de España");
  });

  it("shows a missing value as «sin dato», not as zero", () => {
    const provinces = { ...data.provinces, "44": [...data.provinces["44"].slice(0, -1), null] };
    const markup = html("/vivienda?provincia=teruel", { ...data, provinces });
    expect(markup).toContain("Teruel no tiene dato del último trimestre.");
    expect(markup).toContain("sin dato");
    expect(markup).not.toMatch(/>0 €\/m²/);
  });
});
