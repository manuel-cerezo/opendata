import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Padron, PadronProvince } from "@/lib/api/padron";
import { padronProvinceQuery, padronQuery, queryKeys } from "@/lib/queries";
import PadronPage from "./PadronPage";
import PadronProvinciaPage from "./PadronProvinciaPage";

// The chart needs a canvas.
vi.mock("@/components/padron/PadronChart", () => ({ default: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const data = read("padron.json") as Padron;
const PROVINCES = ["15", "28", "36", "51"];

function app(url: string): ReactNode {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(padronQuery.queryKey, data);
  client.setQueryData(queryKeys.padronIndex(), read("padron/municipios.json"));
  for (const code of PROVINCES) client.setQueryData(padronProvinceQuery(code).queryKey, read(`padron/${code}.json`) as PadronProvince);
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/padron" element={<PadronPage />} />
          <Route path="/padron/:slug" element={<PadronProvinciaPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
// As prerender.tsx draws it.
const html = (url: string) => renderToStaticMarkup(app(url));

describe("/padron", () => {
  it("has in its HTML the search, Spain, the largest, the 52 provinces and the source with its date", () => {
    const markup = html("/padron");
    expect(markup).toContain('type="search"');
    expect(markup).toMatch(/\d\d,\d\d millones de personas/);
    expect(markup).toContain('href="/padron?m=28079"');
    expect(markup.match(/href="\/padron\/[a-z-]+"/g)).toHaveLength(52);
    expect(markup).toContain("Instituto Nacional de Estadística");
    expect(markup).toContain("a 1 de enero de 2026");
    expect(markup).toContain("actualizada el 4 de diciembre de 2026");
  });

  it("shows the municipality of the address, with the figure of each year and none for 1997", () => {
    render(app("/padron?m=28065"));
    const sheet = screen.getByRole("region", { name: "Getafe" });
    expect(within(sheet).getByRole("link", { name: "Madrid" })).toHaveAttribute("href", "/padron/madrid");
    const years = within(sheet).getAllByRole("rowheader", { hidden: true }).map((th) => th.textContent);
    expect(years[0]).toBe(String(data.years.at(-1)));
    expect(years.at(-1)).toBe("1996");
    expect(years).not.toContain("1997");
  });

  it("says that a municipality no longer exists and where it counts", () => {
    const markup = html("/padron?m=36012");
    expect(markup).toContain("Ya no es un municipio: su última cifra es la de 2016.");
    expect(markup).toContain('href="/padron?m=36902"');
    expect(markup).not.toMatch(/Es el \d+/);
    // Created in 2017: nothing before, not a zero.
    expect(html("/padron?m=36902")).toContain("Desde 2017");
  });

  it("says when the code is of nobody", () => {
    for (const code of ["28999", "99001", "hola", "28"]) expect(html(`/padron?m=${code}`), code).toContain("No encontramos ese municipio");
  });

  it("searches with the keyboard: Enter opens the first one and takes the focus to it", async () => {
    const user = userEvent.setup();
    render(app("/padron"));
    const field = screen.getByRole("searchbox", { name: "Busca un municipio" });
    await user.type(field, "la coruña");
    const list = await screen.findByRole("list", { name: "Municipios" });
    expect(within(list).getAllByRole("link")[0]).toHaveAttribute("href", "/padron?m=15030");
    await user.type(field, "{Enter}");
    await waitFor(() => expect(screen.getByRole("heading", { name: "A Coruña" })).toHaveFocus());
    expect(field).toHaveValue("");
    expect(screen.queryByRole("list", { name: "Municipios" })).toBeNull();
  });

  it("says when nothing has that name", async () => {
    const user = userEvent.setup();
    render(app("/padron"));
    await user.type(screen.getByRole("searchbox"), "xyzw");
    expect(await screen.findByText(/Ningún municipio se llama así/)).toBeInTheDocument();
  });
});

describe("/padron/:slug", () => {
  it("has every municipality of the province in its HTML", () => {
    const markup = html("/padron/madrid");
    const { municipalities } = data.provinces["28"];
    // One row each, plus the total.
    expect(markup.match(/<th scope="row"/g)).toHaveLength(municipalities + 1);
    expect(markup).toContain("La Acebeda");
    expect(markup).toContain('aria-current="page"');
  });

  it("writes «sin dato» for the municipalities created in the last ten years", () => {
    expect(html("/padron/pontevedra")).toMatch(/Cerdedo-Cotobade<\/a><\/th>.*?sin dato<\/td><\/tr>/);
  });

  it("doesn't list the only municipality of Ceuta", () => {
    const markup = html("/padron/ceuta");
    expect(markup).toContain("que es un solo municipio");
    expect(markup).not.toContain("Sus municipios");
  });

  it("says when there is no such province", () => {
    expect(html("/padron/atlantida")).toContain("No encontramos esa provincia");
  });
});
