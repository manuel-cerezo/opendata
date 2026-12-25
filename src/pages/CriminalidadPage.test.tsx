import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { KnownCrime } from "@/lib/api/criminalidad";
import { CRIME_PLACES, crimeFigures, formatCases, formatRate, monthsText } from "@/lib/criminalidad";
import { formatDate } from "@/lib/format";
import { knownCrimeQuery } from "@/lib/queries";
import CriminalidadPage from "./CriminalidadPage";

vi.mock("@/components/criminalidad/CrimeChart", () => ({ default: () => <p>Gráfico</p> }));

const data: KnownCrime = JSON.parse(readFileSync("public/data/criminalidad.json", "utf8"));

function page(address = "/criminalidad", shown = data) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(knownCrimeQuery.queryKey, shown);
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <CriminalidadPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("the page of known crime", () => {
  // As prerender.tsx draws it.
  const markup = renderToStaticMarkup(page());

  it("has in its HTML the figures of Spain, its months, the types and every province", () => {
    expect(markup).toMatch(/<h1[^>]*>Delitos conocidos por provincia<\/h1>/);
    expect(markup).toContain(`España, ${monthsText(data)} de ${data.year}:`);
    expect(markup).toContain(`>${formatRate(crimeFigures(data, data.spain).rate)}</dd>`);
    // Two headers, the types, the 52 provinces and Spain.
    expect(markup.match(/<tr>/g)!.length).toBe(2 + data.types.length + 52 + 1);
  });

  it("says what they are, and what they aren't", () => {
    expect(markup).toContain("no todos los que ocurren");
    expect(markup).toContain("no es una clasificación");
    expect(markup).toContain("sin contar a turistas");
    expect(markup).toContain("no son los de un trimestre ni los de un año entero");
    expect(markup).toContain("Con pocos casos, el porcentaje engaña.");
    expect(markup).not.toMatch(/peligros|segur[ao]s? que|peor|mejor/i);
  });

  it("cites both sources, the date of the table and the terms", () => {
    expect(markup).toContain("Origen de los datos: Portal Estadístico de Criminalidad");
    expect(markup).toContain(`actualizada el ${formatDate(data.updated)}`);
    expect(markup).toContain(`href="${data.source.terms}"`);
    expect(markup).toContain("elaboración propia con datos extraídos del sitio web del INE");
    expect(markup).toContain("participan en esta página ni la respaldan");
    expect(markup).toContain('href="/data/criminalidad.json"');
  });

  it("can't be sorted: the provinces stay in alphabetical order", () => {
    render(page());
    const table = screen.getAllByRole("table")[1];
    const names = within(table).getAllByRole("rowheader").map((th) => th.textContent);
    expect(names).toEqual([...CRIME_PLACES.map((p) => p.name), "España"]);
    expect(within(table).queryByRole("button")).toBeNull();
  });

  it("opens with the province of the address and changes with the list", async () => {
    render(page("/criminalidad?provincia=soria"));
    expect(screen.getByRole("heading", { name: "De qué delitos se trata, en Soria" })).toBeInTheDocument();
    expect(await screen.findByText("Gráfico")).toBeInTheDocument();
    // Soria has never had 100 homicides: the cases, without a percentage.
    const homicides = within(screen.getAllByRole("table")[0]).getByRole("row", { name: /^Homicidios y asesinatos/ });
    expect(within(homicides).getByText("pocos casos")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox"), "Madrid");
    expect(screen.getByRole("heading", { name: "Desde 2016, en Madrid" })).toBeInTheDocument();
    expect(screen.getAllByText(formatCases(data.provinces["28"].now[0])).length).toBeGreaterThan(1);
  });

  it("doesn't speak of a part of the year when the figures are of all of it", () => {
    const whole = renderToStaticMarkup(page("/criminalidad", { ...data, quarter: 4 }));
    expect(whole).toContain("de enero a diciembre");
    expect(whole).not.toContain("ni los de un año entero");
    expect(whole).not.toContain("No es una tasa anual.");
  });
});
