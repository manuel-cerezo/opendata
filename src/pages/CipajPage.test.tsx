import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CIPAJ_PATH, INFO_JOVEN_URL, type CipajData } from "@/lib/cipaj";
import { cipajQuery } from "@/lib/queries";
import CipajPage from "./CipajPage";

const file: CipajData = JSON.parse(readFileSync("public/data/cipaj.json", "utf8"));

const withAds: CipajData = {
  ...file,
  checked: "2026-12-17",
  total: 3,
  ads: [
    { id: "3", title: "Busco camarero para fines de semana", text: "Bar en el centro.", type: 8, date: "2026-12-16" },
    { id: "2", title: "Doy clases de inglés", text: "Profesora nativa, a domicilio.", type: 4, date: "2026-12-12" },
    { id: "1", title: "Alquilo habitación", text: "Cerca de la universidad.", type: 2, date: "2026-12-01" },
  ],
};

/** As prerender.tsx draws it: with the file of the ads, and without the record of datos.gob.es. */
function page(data: CipajData) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(cipajQuery.queryKey, data);
  const tree = (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/${CIPAJ_PATH}`]}>
        <CipajPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return tree;
}

describe("the page of the ads of the CIPAJ", () => {
  it("says there are none, when, and where to look, in the prerendered HTML", () => {
    const html = renderToStaticMarkup(page({ ...file, checked: "2026-12-17", total: 0, ads: [] }));
    expect(html).toContain("<h1");
    expect(html).toContain("Anuncios del CIPAJ de Zaragoza");
    expect(html).toContain("Ahora no hay anuncios publicados");
    expect(html).toContain("17 de diciembre de 2026");
    expect(html).toContain("no es del CIPAJ ni del Ayuntamiento");
    expect(html).toContain(`href="${INFO_JOVEN_URL}"`);
    expect(html).toContain("Ficha técnica del conjunto de datos");
    // The record of datos.gob.es goes below everything else.
    expect(html.indexOf("Dónde buscar ahora")).toBeLessThan(html.indexOf("Ficha técnica"));
  });

  it("shows the ads, newest first, with their type and date, in the prerendered HTML", () => {
    const html = renderToStaticMarkup(page(withAds));
    expect(html).toContain("3 anuncios el 17 de diciembre de 2026");
    expect(html.indexOf("Busco camarero")).toBeLessThan(html.indexOf("Alquilo habitación"));
    expect(html).toContain("Empleo (oferta)");
    expect(html).toMatch(/<time dateTime="2026-12-12">12 de diciembre de 2026<\/time>/i);
    expect(html).not.toContain("Ahora no hay anuncios");
  });

  it("filters them by type", async () => {
    render(page(withAds));
    await userEvent.click(screen.getByRole("button", { name: /Clases particulares/ }));
    expect(screen.getByText("Doy clases de inglés")).toBeInTheDocument();
    expect(screen.queryByText("Busco camarero para fines de semana")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Todos/ }));
    expect(screen.getByText("Busco camarero para fines de semana")).toBeInTheDocument();
  });

  it("is the one address of the page for search engines", () => {
    render(page(withAds));
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toMatch(new RegExp(`/${CIPAJ_PATH}$`));
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
