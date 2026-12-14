import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CatalogoPage from "./CatalogoPage";
import DatasetsPage from "./DatasetsPage";
import DataGobPage from "./DataGobPage";

// As prerender.tsx draws them: without the data of datos.gob.es, which only the browser asks for.
function html(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <MemoryRouter>{page}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("esqueletos en el HTML prerenderizado", () => {
  it.each([
    ["/catalogo", <CatalogoPage />, "Buscando lo último…"],
    ["/datasets", <DatasetsPage />, "Buscando conjuntos…"],
    ["/datos-gob-es", <DataGobPage />, "Analizando el catálogo…"],
  ])("%s sale ya con su esqueleto, no con un spinner", (_, page, label) => {
    const markup = html(page);
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain(label);
    expect(markup).toContain("motion-safe:animate-pulse");
    expect(markup).not.toContain("animate-spin");
  });
});
