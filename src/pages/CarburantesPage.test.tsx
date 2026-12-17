import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { CheapestStations, FuelPrices } from "@/lib/api/carburantes";
import { formatPrice } from "@/lib/carburantes";
import { cheapestStationsQuery, fuelPricesQuery } from "@/lib/queries";
import CarburantesPage from "./CarburantesPage";
import CarburantesProvinciaPage from "./CarburantesProvinciaPage";

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const prices: FuelPrices = read("carburantes.json");
const stations: CheapestStations = read("carburantes-gasolineras.json");

// As prerender.tsx draws them, with the files of the day already in place.
function html(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(fuelPricesQuery.queryKey, prices);
  client.setQueryData(cheapestStationsQuery.queryKey, stations);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/carburantes" element={<CarburantesPage />} />
          <Route path="/carburantes/:slug" element={<CarburantesProvinciaPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("the page of the fuels", () => {
  it("has the averages of Spain, every province with its page, and the source with its date", () => {
    const markup = html("/carburantes");
    expect(markup).toMatch(/<h1[^>]*>Precio de la gasolina y el diésel hoy<\/h1>/);
    expect(markup).toContain(formatPrice(prices.spain.g95!));
    expect(markup).toContain(formatPrice(prices.spain.goa!));
    expect(markup).toContain('href="/carburantes/cadiz"');
    expect(markup).toContain('href="/carburantes/santa-cruz-de-tenerife"');
    expect(markup).toContain("Geoportal de Gasolineras");
    expect(markup).toContain("CC BY 4.0");
  });
});

describe("the page of a province", () => {
  it("has its prices, against Spain, and its cheapest stations", () => {
    const markup = html("/carburantes/cadiz");
    const cadiz = prices.provinces["11"];
    expect(markup).toMatch(/<h1[^>]*>Precio de la gasolina y el diésel en Cádiz hoy<\/h1>/);
    expect(markup).toContain(formatPrice(cadiz.g95!));
    expect(markup).toContain(formatPrice(cadiz.goa!));
    expect(markup).toMatch(/(más|menos) que la media de España|Lo mismo que la media de España/);
    const cheapest = stations.provinces["11"].g95[0];
    expect(markup).toContain(`${formatPrice(cheapest.price)} €`);
    expect(markup).toContain('href="/carburantes"');
    expect(markup).toContain('href="/carburantes/sevilla"');
  });

  it("says when there is no such province", () => {
    expect(html("/carburantes/atlantida")).toContain("No encontramos esa provincia");
  });
});
