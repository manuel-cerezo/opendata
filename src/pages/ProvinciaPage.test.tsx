import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import type { ReservoirSnapshot } from "@/lib/api/embalses";
import { reservoirsQuery } from "@/lib/queries";
import EmbalsePage from "./EmbalsePage";
import EmbalsesPage from "./EmbalsesPage";
import ProvinciaPage from "./ProvinciaPage";

const snapshot: ReservoirSnapshot = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));

// As prerender.tsx draws them, with the bulletin already in place.
function html(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(reservoirsQuery.queryKey, snapshot);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/embalses" element={<EmbalsesPage />} />
          <Route path="/embalses/provincia/:slug" element={<ProvinciaPage />} />
          <Route path="/embalses/:slug" element={<EmbalsePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("the page of a province", () => {
  it("lists its reservoirs with their % and hm³, its total and why it doesn't match the basins", () => {
    const markup = html("/embalses/provincia/huesca");
    expect(markup).toMatch(/<h1[^>]*>Los embalses de Huesca están al \d+ %<\/h1>/);
    expect(markup).toContain('href="/embalses/mequinenza"');
    expect(markup).toContain("Mequinenza (con Zaragoza)");
    expect(markup).toContain("no suman lo mismo que las cuencas");
    expect(markup).toContain('href="/embalses/cuenca/ebro"');
    expect(markup).toContain('href="/embalses/provincia/zaragoza"');
    expect(markup).toContain('href="/carburantes/huesca"');
  });

  it("says when there is no such province", () => {
    expect(html("/embalses/provincia/atlantida")).toContain("No hay embalses del boletín en esa provincia");
  });
});

describe("links to the provinces", () => {
  it("from each reservoir", () => {
    const markup = html("/embalses/mequinenza");
    expect(markup).toMatch(/Está entre las provincias de <a [^>]*href="\/embalses\/provincia\/huesca"[^>]*>Huesca<\/a> y <a /);
    expect(markup).toContain('href="/embalses/provincia/zaragoza"');
  });

  it("from the page of all the reservoirs", () => {
    const markup = html("/embalses");
    expect(markup).toContain('id="provincias"');
    expect(markup).toContain('href="/embalses/provincia/cadiz"');
  });
});
