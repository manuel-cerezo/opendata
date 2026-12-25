import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { Broadband } from "@/lib/api/bandaAncha";
import { broadbandMonths, broadbandProvinces, broadbandYears, formatMillions, formatRate, formatShare, shareOf } from "@/lib/bandaAncha";
import { periodText } from "@/lib/pagesSeo";
import { broadbandQuery } from "@/lib/queries";
import BandaAnchaPage from "./BandaAnchaPage";

vi.mock("@/components/banda-ancha/BroadbandChart", () => ({ default: () => <p>Gráfico</p> }));

const data: Broadband = JSON.parse(readFileSync("public/data/banda-ancha.json", "utf8"));

function page() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(broadbandQuery.queryKey, data);
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/banda-ancha"]}>
        <BandaAnchaPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("the page of fixed broadband", () => {
  // As prerender.tsx draws it.
  const markup = renderToStaticMarkup(page());
  const last = broadbandMonths(data).at(-1)!;

  it("has in its HTML the last month, with its date, and both tables", () => {
    expect(markup).toMatch(/<h1[^>]*>Fibra, ADSL y cable: el internet fijo en España<\/h1>/);
    expect(markup).toContain(`España, en ${periodText(last.month)}:`);
    expect(markup).toContain(`${formatMillions(last.fibre!)} son de fibra`);
    expect(markup).toContain(`>${formatRate(data.rate)}</span>`);
    expect(markup).toContain(`En cada provincia, en ${data.year}`);
    // The years, the 52 provinces, Spain and two headers.
    expect(markup.match(/<tr>/g)!.length).toBe(broadbandYears(data).length + 52 + 1 + 2);
  });

  it("doesn't pass off the lines as coverage or homes, and says that companies count", () => {
    expect(markup).toContain("de hogares y de empresas");
    expect(markup).toContain("No dicen a cuántos sitios llega la fibra");
    expect(markup).toContain("Un hueco no es un cero.");
  });

  it("cites the source, its dates, its changes and the licence it shares", () => {
    expect(markup).toContain("Origen de los datos: Comisión Nacional de los Mercados y la Competencia (CNMC)");
    expect(markup).toContain("Qué hemos cambiado");
    expect(markup).toContain('href="https://creativecommons.org/licenses/by-sa/4.0/deed.es"');
    expect(markup).toContain("se comparten con la misma licencia, CC BY-SA 4.0");
    expect(markup).toContain('href="/data/banda-ancha.json"');
  });

  it("sorts the provinces by their share of fibre and by their lines per person", async () => {
    render(page());
    expect(await screen.findByText("Gráfico")).toBeInTheDocument();
    const table = screen.getAllByRole("table")[1];
    const first = () => within(within(table).getAllByRole("row")[1]).getByRole("rowheader").textContent;
    expect(first()).toBe("A Coruña");
    const provinces = broadbandProvinces(data);
    const most = (value: (p: (typeof provinces)[number]) => number) => provinces.reduce((a, b) => (value(b) > value(a) ? b : a)).name;
    await userEvent.click(within(table).getByRole("button", { name: "Parte de fibra" }));
    expect(first()).toBe(most((p) => p.fibre!));
    await userEvent.click(within(table).getByRole("button", { name: "Líneas por 100 hab." }));
    expect(first()).toBe(most((p) => p.rate));
  });

  it("says «sin dato» where the source has no lines", () => {
    render(page());
    const rows = within(screen.getAllByRole("table")[0]).getAllByRole("row");
    // The oldest year has neither fibre nor its share nor «Otras».
    expect(within(rows.at(-1)!).getAllByText("sin dato")).toHaveLength(3);
    expect(within(rows[1]).getByText(formatShare(shareOf(last, "fibre")!))).toBeInTheDocument();
  });
});
