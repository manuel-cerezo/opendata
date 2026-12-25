import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { OIL_GRADES } from "@/constants/oliveOil";
import type { OliveOilPrices } from "@/lib/api/aceite";
import { formatKilo, formatPrice, weekText, type OilWeek } from "@/lib/aceite";
import { oliveOilQuery } from "@/lib/queries";
import AceitePage from "./AceitePage";

vi.mock("@/components/aceite/OilChart", () => ({ default: ({ weeks }: { weeks: OilWeek[] }) => <p>Gráfico de {weeks.length} semanas</p> }));

const data: OliveOilPrices = JSON.parse(readFileSync("public/data/aceite.json", "utf8"));

function page(prices = data) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(oliveOilQuery.queryKey, prices);
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/aceite"]}>
        <AceitePage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("the page of the price of olive oil", () => {
  // As prerender.tsx draws it.
  const markup = renderToStaticMarkup(page());

  it("has in its HTML the last price of each grade, with its week, its tables and its source", () => {
    expect(markup).toMatch(/<h1[^>]*>Precio del aceite de oliva en origen<\/h1>/);
    expect(markup).toContain(weekText(data.weeks.at(-1)!));
    for (const { key } of OIL_GRADES) expect(markup).toContain(`>${formatKilo(data.spain[key].at(-1)!)}</span>`);
    // 52 weeks, 8 markets and two headers.
    expect(markup.match(/<tr>/g)!.length).toBeGreaterThanOrEqual(60);
    expect(markup).toContain("Fuente: Comisión Europea");
    expect(markup).toContain("CC BY 4.0");
    expect(markup).toContain('href="/data/aceite.json"');
  });

  it("makes clear that it isn't the price of the shop, and never gives it per litre", () => {
    expect(markup).toContain("No es el precio del supermercado");
    expect(markup).toContain("Sin descontar la inflación.");
    expect(markup).not.toMatch(/€\/l\b|euros (el|por) litro/);
  });

  it("changes the period of the chart", async () => {
    render(page());
    expect(await screen.findByText(`Gráfico de ${data.weeks.length} semanas`)).toBeInTheDocument();
    const year = screen.getByRole("button", { name: "Un año" });
    expect(year).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(year);
    expect(year).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Gráfico de 53 semanas")).toBeInTheDocument();
  });

  it("says «sin dato» in a missing week, and dates the old price of a market", () => {
    const at = data.weeks.length - 3;
    const gap = (values: (number | null)[]) => values.map((v, i) => (i === at ? null : v));
    const { extra, virgin, lampante } = data.spain;
    const markets = { ES616: { extra: { week: "2026-11-16", price: 310 }, virgin: null, lampante: null } };
    render(page({ ...data, spain: { extra: gap(extra), virgin: gap(virgin), lampante: gap(lampante) }, markets }));
    const [weeks, places] = screen.getAllByRole("table");
    expect(within(within(weeks).getAllByRole("row")[3]).getAllByText("sin dato")).toHaveLength(3);
    const jaen = within(places).getAllByRole("row")[1];
    expect(within(jaen).getByText(formatPrice(310))).toBeInTheDocument();
    expect(within(jaen).getByText("16 – 22 nov 2026")).toBeInTheDocument();
    expect(within(jaen).getAllByText("sin dato")).toHaveLength(2);
  });
});
