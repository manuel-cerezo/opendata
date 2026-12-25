import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { formatDate } from "@/lib/format";
import { formatPopulation } from "@/lib/padron";
import type { Padron, PadronProvince } from "@/lib/api/padron";
import { padronProvinceQuery, padronQuery, queryKeys } from "@/lib/queries";
import PadronPage from "./PadronPage";
import PadronProvinciaPage from "./PadronProvinciaPage";

// The chart needs a canvas.
vi.mock("@/components/padron/PadronChart", () => ({ default: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const data = read("padron.json") as Padron;
const LAST = data.years.at(-1)!;
const PROVINCES = ["15", "28", "36", "48", "51"];

function app(url: string, changed: Record<string, PadronProvince> = {}): ReactNode {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(padronQuery.queryKey, data);
  client.setQueryData(queryKeys.padronIndex(), read("padron/municipios.json"));
  for (const code of PROVINCES) client.setQueryData(padronProvinceQuery(code).queryKey, changed[code] ?? (read(`padron/${code}.json`) as PadronProvince));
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
const html = (url: string, changed?: Record<string, PadronProvince>) => renderToStaticMarkup(app(url, changed));

describe("/padron", () => {
  it("has in its HTML the search, Spain, the largest, the 52 provinces and the source with its date", () => {
    const markup = html("/padron");
    expect(markup).toContain('type="search"');
    expect(markup).toMatch(/\d\d,\d\d millones de personas/);
    expect(markup).toContain('href="/padron?m=28079"');
    expect(markup.match(/href="\/padron\/[a-z-]+"/g)).toHaveLength(52);
    expect(markup).toContain("Instituto Nacional de Estadística");
    expect(markup).toContain(`a 1 de enero de ${LAST}`);
    expect(markup).toContain(`actualizada el ${formatDate(data.updated)}`);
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

  it("shows the men and women of the last year, that add up to its people", () => {
    render(app("/padron?m=28065"));
    const sexes = screen.getByRole("region", { name: "Hombres y mujeres" });
    const madrid = read("padron/28.json") as PadronProvince;
    const [, population, both] = madrid.municipalities["28065"];
    const [men, women] = both!;
    expect(men + women).toBe(population.at(-1));
    expect(within(sexes).getByText(`Hombres en ${LAST}`).nextSibling).toHaveTextContent(formatPopulation(men));
    expect(within(sexes).getByText(`Mujeres en ${LAST}`).nextSibling).toHaveTextContent(formatPopulation(women));
    expect(within(sexes).getAllByText(/^\d\d,\d % de los habitantes$/)).toHaveLength(2);
  });

  it("says when the men and women are missing or don't add up, without a zero", () => {
    const madrid = read("padron/28.json") as PadronProvince;
    const [name, population, both] = madrid.municipalities["28065"];
    const withSexes = (sexes: [number, number] | null) =>
      html("/padron?m=28065", { "28": { ...madrid, municipalities: { ...madrid.municipalities, "28065": [name, population, sexes] } } });
    const missing = withSexes(null);
    expect(missing).toContain(`No tenemos cuántos eran hombres y cuántos mujeres en ${LAST}.`);
    expect(missing).not.toContain("de los habitantes");
    expect(missing).not.toMatch(/<dd[^>]*>0<\/dd>/);
    const odd = withSexes([both![0], both![1] - 1]);
    expect(odd).toContain("Las cifras del INE no cuadran");
    expect(odd).not.toContain("% de los habitantes");
    // Nobody keeps the ones of the municipalities that no longer exist.
    expect(html("/padron?m=36012")).toContain("No tenemos cuántos eran hombres y cuántos mujeres en 2016.");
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
    // Usansolo, of 2024: it won't have ten years until 2034.
    expect(html("/padron/bizkaia")).toMatch(/Usansolo<\/a><\/th>.*?sin dato<\/td><\/tr>/);
  });

  it("has the men and women of the whole province, also in Ceuta", () => {
    for (const slug of ["madrid", "ceuta"]) expect(html(`/padron/${slug}`), slug).toMatch(/Mujeres en \d{4}<\/dt><dd[^>]*>[1-9]/);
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
