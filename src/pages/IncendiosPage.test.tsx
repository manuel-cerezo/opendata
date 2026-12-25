import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import type { BurnedArea } from "@/lib/api/incendios";
import { burnedFigures, dayText, formatHa, roundHa } from "@/lib/incendios";
import { burnedAreaQuery } from "@/lib/queries";
import IncendiosPage from "./IncendiosPage";

vi.mock("@/components/incendios/BurnedChart", () => ({ default: ({ label }: { label: string }) => <p>{label}</p> }));

const data: BurnedArea = JSON.parse(readFileSync("public/data/incendios.json", "utf8"));

function page(area = data) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(burnedAreaQuery.queryKey, area);
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/incendios"]}>
        <IncendiosPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("the page of the area burned", () => {
  // As prerender.tsx draws it.
  const markup = renderToStaticMarkup(page());

  it("has in its HTML the total, the average, its date, its tables and its source", () => {
    const { total, mean } = burnedFigures(data);
    expect(markup).toMatch(/<h1[^>]*>Superficie quemada por incendios<\/h1>/);
    expect(markup).toContain(`>${roundHa(total)}</dd>`);
    expect(markup).toContain(`>${roundHa(mean)}</dd>`);
    expect(markup).toContain(`hasta el ${dayText(data.until)}`);
    expect(markup).toContain(formatHa(data.history[2025].total));
    expect(markup.match(/<tr>/g)!.length).toBeGreaterThanOrEqual(data.weeks.length + Object.keys(data.history).length + 4);
    expect(markup).toContain("CC BY 4.0");
    expect(markup).toContain('href="/data/incendios.json"');
  });

  it("makes clear that it's an estimate, not the official figure, and counts no fires", () => {
    expect(markup).toContain("no la estadística oficial");
    expect(markup).toContain("30 hectáreas o más");
    expect(markup).toContain("estadisticas-avances.html");
    expect(markup).not.toMatch(/\d incendios/);
  });

  it("in January compares with nothing yet, and gives the whole year before", () => {
    const history = { ...data.history, [data.year]: { total: 302_131, weeks: Array.from({ length: 52 }, (_, i) => data.weeks[i] ?? 0) } };
    const { container } = render(page({ ...data, year: data.year + 1, until: `${data.year + 1}-01-07`, weeks: [0], history }));
    expect(container).toHaveTextContent("Aún es pronto para comparar con otros años");
    expect(container).toHaveTextContent(`En todo ${data.year} fueron unas 302.000.`);
    expect(container).toHaveTextContent("los satélites no han visto en España ningún incendio de unas 30 hectáreas o más");
    expect(container).not.toHaveTextContent("veces la media");
    const [weeks, years] = screen.getAllByRole("table");
    expect(within(weeks).getAllByRole("row")).toHaveLength(2);
    expect(within(years).getByText("Sin cerrar")).toBeInTheDocument();
  });
});
