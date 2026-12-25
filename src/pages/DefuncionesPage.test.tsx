import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { WeeklyDeaths } from "@/lib/api/defunciones";
import { SPAIN, deathWeeks, formatDeaths, headlineWeek, placeBySlug, weekRangeText } from "@/lib/defunciones";
import { weeklyDeathsQuery } from "@/lib/queries";
import DefuncionesPage from "./DefuncionesPage";

vi.mock("@/components/defunciones/DeathsChart", () => ({ default: () => null }));

const data: WeeklyDeaths = JSON.parse(readFileSync("public/data/defunciones.json", "utf8"));

function page(path = "/defunciones") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(weeklyDeathsQuery.queryKey, data);
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <DefuncionesPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("the page of the weekly deaths", () => {
  // As prerender.tsx draws it.
  const markup = renderToStaticMarkup(page());

  it("has in its HTML the last settled week of Spain, every week in the table and the source", () => {
    const week = headlineWeek(deathWeeks(data, SPAIN))!;
    expect(markup).toMatch(/<h1[^>]*>Defunciones por semana<\/h1>/);
    expect(markup).toContain(`${formatDeaths(week.deaths)} personas`);
    expect(markup).toContain(weekRangeText(week));
    expect(markup.match(/<tr>/g)!.length).toBeGreaterThanOrEqual(53);
    expect(markup.match(/Aún incompleta</g)).toHaveLength(2);
    expect(markup).toContain("Elaboración propia con datos extraídos del sitio web del INE");
    expect(markup).toContain('href="/data/defunciones.json"');
  });

  it("says what the comparison isn't, and never talks of excess deaths", () => {
    expect(markup).toContain("no dicen de qué murió nadie");
    expect(markup).toContain("No dice la causa.");
    expect(markup).not.toMatch(/exceso|sobremortalidad/i);
  });

  it("changes to the community chosen, and opens with the one in the address", async () => {
    render(page("/defunciones?comunidad=galicia"));
    const select = screen.getByRole("combobox", { name: "Ver los datos de" });
    expect(select).toHaveValue("galicia");
    expect(screen.getByRole("heading", { name: "El último año, en Galicia" })).toBeInTheDocument();
    await userEvent.selectOptions(select, "Ceuta");
    const ceuta = headlineWeek(deathWeeks(data, placeBySlug("ceuta")))!;
    expect(screen.getByText(`${formatDeaths(ceuta.deaths)} personas`)).toBeInTheDocument();
    const [, latest] = within(screen.getByRole("table")).getAllByRole("row");
    expect(within(latest).getByText("Aún incompleta")).toBeInTheDocument();
  });
});
