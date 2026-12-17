import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { EURIBOR, MORTGAGE_RATE } from "@/constants/ineIndicators";
import type { MortgageSeries } from "@/lib/api/hipotecas";
import { formatRate, latestReading } from "@/lib/hipotecas";
import { periodText } from "@/lib/pagesSeo";
import { ineQuery, mortgageQuery } from "@/lib/queries";
import EuriborPage from "./EuriborPage";
import IndicadoresPage from "./IndicadoresPage";

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const mortgage: MortgageSeries = read("hipotecas.json");

// As prerender.tsx draws them, with the files already in place.
function html(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(mortgageQuery.queryKey, mortgage);
  client.setQueryData(ineQuery.queryKey, read("indicadores.json"));
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("the page of the Euríbor", () => {
  it("has the last Euríbor and mortgage rate with their months, the tables and the source", () => {
    const markup = html(<EuriborPage />);
    const euribor = latestReading(mortgage[EURIBOR])!;
    const rate = latestReading(mortgage[MORTGAGE_RATE])!;
    expect(markup).toMatch(/<h1[^>]*>Euríbor hoy<\/h1>/);
    expect(markup).toContain(formatRate(euribor.value));
    expect(markup).toContain(`en ${periodText(euribor.period)}`);
    expect(markup).toContain(formatRate(rate.value));
    expect(markup).toContain("El Euríbor de cada mes");
    expect(markup).toMatch(/<th scope="row"[^>]*>1999<\/th>/);
    expect(markup).toContain("Banco de España");
    expect(markup).toContain('href="/data/hipotecas.json"');
  });
});

describe("the Indicators", () => {
  it("have the mortgages, with the Euríbor and a link to its page", () => {
    const markup = html(<IndicadoresPage />);
    expect(markup).toContain('id="hipotecas"');
    expect(markup).toContain("Euríbor a un año");
    expect(markup).toContain(formatRate(latestReading(mortgage[EURIBOR])!.value).replace(/\s%$/, ""));
    expect(markup).toContain('href="/euribor"');
  });
});
