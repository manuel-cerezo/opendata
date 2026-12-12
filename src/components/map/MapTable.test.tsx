import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { Reservoir, ReservoirSnapshot } from "@/lib/api/embalses";
import type { UnemploymentMap } from "@/lib/api/paro";
import type { WeeklyRain } from "@/lib/api/pluviometros";
import type { RiverFlow } from "@/lib/api/rios";
import { queryKeys } from "@/lib/queries";
import HomePage from "@/pages/HomePage";
import { MapTable, type MapTableLayer } from "./MapTable";

function reservoir(name: string, basin: string, water: number, capacity: number, weekChange: number | null): Reservoir {
  return { id: name.length, slug: name, name, basin, use: "supply", lon: -4, lat: 40, water, capacity, weekChange, yearAgo: null, fiveYearMean: null, tenYearMean: null };
}

const reservoirs: ReservoirSnapshot = {
  date: "2026-12-09",
  totals: { capacity: 300, water: 165, weekChange: 7, yearAgo: null, fiveYearMean: null, tenYearMean: null },
  history: [],
  reservoirs: [reservoir("Alcántara", "Tajo", 45, 100, 5), reservoir("Cedillo", "Tajo", 90, 100, 1), reservoir("Almendra", "Duero", 30, 100, 1)],
};

const unemployment: UnemploymentMap = { period: "2026-Q3", spain: 10.18, rates: { "28": 8.18, "11": 15.37, "42": 10.2 } };

const rain: WeeklyRain = {
  date: "2026-12-09",
  since: 1995,
  stations: [
    { id: 1, name: "Santiago", zone: "Galicia Costa", lon: -8.5, lat: 42.9, rain: 65, normal: 40 },
    { id: 2, name: "Almería", zone: "Cuencas Mediterráneas Andaluzas", lon: -2.4, lat: 36.8, rain: 0, normal: null },
  ],
};

const rivers: RiverFlow = {
  date: "2026-12-09",
  since: 2001,
  stations: [
    { id: 1, river: "Ebro", place: "Zaragoza", zone: "Ebro", lon: -0.9, lat: 41.6, flow: 300, normal: 100, dam: null },
    { id: 2, river: "Tajo", place: "Aranjuez", zone: "Tajo", lon: -3.6, lat: 40, flow: null, normal: 20, dam: null },
    { id: 3, river: "Tajo", place: "Cedillo", zone: "Tajo", lon: -7.5, lat: 39.7, flow: 925, normal: 111, dam: "Cedillo" },
  ],
};

function client() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(queryKeys.reservoirs(), reservoirs);
  queryClient.setQueryData(queryKeys.unemploymentMap(), unemployment);
  queryClient.setQueryData(queryKeys.weeklyRain(), rain);
  queryClient.setQueryData(queryKeys.riverFlow(), rivers);
  return queryClient;
}

function renderTable(layer: MapTableLayer, onClose = vi.fn()) {
  render(
    <QueryClientProvider client={client()}>
      <MemoryRouter>
        <MapTable layer={layer} open onClose={onClose} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return screen.getByRole("table");
}

const cellsOf = (row: HTMLElement) => [...row.querySelectorAll("th, td")].map((c) => c.textContent?.replace(/\u00a0/g, " "));

describe("MapTable", () => {
  it("shows each basin of the bulletin, with the peninsula apart and the source in the caption", () => {
    const table = renderTable("agua");
    expect(screen.getByRole("region", { name: "Agua embalsada por cuencas" })).toHaveFocus();
    expect(within(table).getByText(/boletín hidrológico del 9 de diciembre de 2026/)).toBeInTheDocument();
    const [, tajo, duero, total] = within(table).getAllByRole("row");
    expect(cellsOf(tajo)).toEqual(["Tajo", "68 %", "135 hm³", "200 hm³", "+6 hm³"]);
    expect(within(tajo).getByRole("link", { name: "Tajo" })).toHaveAttribute("href", "/embalses/cuenca/tajo");
    expect(cellsOf(duero)).toEqual(["Duero", "30 %", "30 hm³", "100 hm³", "+1 hm³"]);
    expect(cellsOf(total)).toEqual(["Península", "55 %", "165 hm³", "300 hm³", "+7 hm³"]);
    expect(screen.getByText(/Las islas, Ceuta y Melilla no salen en el boletín/)).toBeInTheDocument();
  });

  it("shows the unemployment of each province against the average", () => {
    const table = renderTable("paro");
    expect(within(table).getByText(/Encuesta de Población Activa, T3 2026/)).toBeInTheDocument();
    const rows = within(table).getAllByRole("row");
    expect(cellsOf(rows[1])).toEqual(["Cádiz", "15,4 %", "+5,2 puntos"]);
    expect(cellsOf(rows[2])).toEqual(["Madrid", "8,2 %", "−2,0 puntos"]);
    expect(cellsOf(rows[3])).toEqual(["Soria", "10,2 %", "igual"]);
    expect(cellsOf(rows[4])).toEqual(["España", "10,2 %", ""]);
  });

  it("compares the rain of each station with the usual", () => {
    const table = renderTable("lluvia");
    const rows = within(table).getAllByRole("row");
    expect(cellsOf(rows[1])).toEqual(["Santiago", "Galicia Costa", "65 mm", "40 mm", "Más de lo normal"]);
    expect(cellsOf(rows[2])).toEqual(["Almería", "Cuencas Mediterráneas Andaluzas", "0 mm", "sin dato", "sin dato"]);
  });

  it("keeps the gauging stations without data, as such, at the end", () => {
    const table = renderTable("rios");
    const rows = within(table).getAllByRole("row");
    expect(cellsOf(rows[1])).toEqual(["Cedillo", "Tajo", "Tajo", "925 m³/s", "111 m³/s", "Bajo la presa de Cedillo"]);
    expect(cellsOf(rows[2])).toEqual(["Zaragoza", "Ebro", "Ebro", "300 m³/s", "100 m³/s", "El doble o más"]);
    expect(cellsOf(rows[3])).toEqual(["Aranjuez", "Tajo", "Tajo", "sin dato", "20 m³/s", "sin dato"]);
    fireEvent.click(within(table).getByRole("button", { name: /Caudal/ }));
    expect(within(table).getAllByRole("row")[3]).toHaveTextContent("Aranjuez");
  });

  it("tells apart the stations below a dam, after the rest", () => {
    const table = renderTable("rios");
    fireEvent.click(within(table).getByRole("button", { name: /Frente a lo normal/ }));
    const rows = within(table).getAllByRole("row");
    expect(rows.map((r) => cellsOf(r)[0]).slice(1)).toEqual(["Zaragoza", "Cedillo", "Aranjuez"]);
  });

  it("closes with Escape and with its button", () => {
    const onClose = vi.fn();
    renderTable("rios", onClose);
    fireEvent.keyDown(screen.getByRole("table"), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Cerrar la tabla" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("HomePage with the table", () => {
  function renderHome() {
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
  }

  it("has the table of the default layer in the page, hidden until asked", () => {
    renderHome();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("table", { hidden: true })).toHaveTextContent("Tajo");
  });

  it("opens the table, follows the layer, announces the change and gives the focus back", () => {
    renderHome();
    const toggle = screen.getByRole("button", { name: /tabla/i, expanded: false });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("region", { name: "Agua embalsada por cuencas" })).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: /Paro/, pressed: false }));
    expect(screen.getByRole("region", { name: "Tasa de paro por provincias" })).toBeInTheDocument();
    expect(screen.getByText("Capa del mapa: tasa de paro. La tabla muestra ahora sus datos.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar la tabla" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });
});
