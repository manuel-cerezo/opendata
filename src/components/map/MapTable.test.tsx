import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { AirportPassengers } from "@/lib/api/aeropuertos";
import type { Reservoir, ReservoirSnapshot } from "@/lib/api/embalses";
import type { RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import type { WeeklyRain } from "@/lib/api/pluviometros";
import type { RiverFlow } from "@/lib/api/rios";
import type { EarthquakeData } from "@/lib/api/terremotos";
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

/** Thirteen months: from November of 2025 to November of 2026. */
const months = Array.from({ length: 13 }, (_, i) => (i < 2 ? `2025-${11 + i}` : `2026-${String(i - 1).padStart(2, "0")}`));
const flat = (first: number, beforeLast: number, last: number) => [first, ...Array<number>(10).fill(first), beforeLast, last];
const registered: RegisteredUnemployment = {
  source: { name: "Paro registrado por municipio", author: "SEPE", url: "https://datos.gob.es/" },
  updated: "2026-12-09",
  months,
  spain: flat(2_424_454, 2_422_209, 2_417_941),
  provinces: { "11": flat(100_000, 99_172, 98_201), "28": flat(280_000, 287_000, 286_909), "42": flat(2565, 3050, 3008) },
};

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

const airports: AirportPassengers = {
  month: "2026-06",
  previousMonth: "2025-06",
  updated: "2026-12-03",
  source: { name: "Eurostat", dataset: "avia_paoa", measure: "PAS_BRD", license: "CC BY 4.0", url: "https://ec.europa.eu/eurostat/databrowser/view/avia_paoa/default/table" },
  total: { passengers: 6_087_242, previous: 5_823_528, change: 4.53 },
  airports: [
    { code: "LEMD", name: "Madrid-Barajas", lon: -3.57, lat: 40.49, passengers: 6_078_216, previous: 5_820_426, change: 4.43 },
    { code: "LEVD", name: "Valladolid", lon: -4.85, lat: 41.71, passengers: 9026, previous: 3102, change: 190.97 },
    { code: "LEZZ", name: "Nuevo", lon: null, lat: null, passengers: 500, previous: null, change: null },
  ],
};

const quakeSource = {
  name: "Instituto Geográfico Nacional (IGN)",
  dataset: "Red Sísmica Nacional",
  url: "https://www.ign.es/web/ign/portal/ultimos-terremotos",
  dataUrl: "https://www.ign.es/web/resources/sismologia/tproximos/terremotos.js",
  license: "CC BY 4.0",
  licenseNote: "Orden FOM/2807/2015",
  licenseUrl: "https://www.ign.es/web/ign/portal/info-aviso-legal",
};

const quake = (id: string, time: string, magnitude: number | null, place: string, depthKm = 12) => ({
  id,
  time,
  timestamp: Date.parse(time),
  lon: -3.6,
  lat: 37.1,
  magnitude,
  magnitudeType: "mbLg",
  depthKm,
  intensity: null,
  place,
});

const recentQuake = quake("es1", "2026-12-14T10:14:39.000Z", 1.5, "NE DARRO.GR");
const canaryQuake = quake("es2", "2026-12-13T22:00:00.000Z", 3.2, "ATLÁNTICO-CANARIAS", 22);
const olderQuake = quake("es3", "2026-12-08T09:00:00.000Z", null, "SE IBARGOITI.NA");

const earthquakes: EarthquakeData = {
  source: quakeSource,
  updated: "2026-12-14T15:08:01.000Z",
  updatedFrom: "ign",
  windows: {
    3: { days: 3, earthquakes: [recentQuake, canaryQuake], counts: { source: 2, invalid: 0, outside: 0, expired: 0, duplicates: 0 } },
    10: {
      days: 10,
      earthquakes: [recentQuake, canaryQuake, olderQuake],
      counts: { source: 3, invalid: 0, outside: 0, expired: 0, duplicates: 0 },
    },
    30: {
      days: 30,
      earthquakes: [recentQuake, canaryQuake, olderQuake],
      counts: { source: 3, invalid: 0, outside: 0, expired: 0, duplicates: 0 },
    },
  },
};

function client(overrides?: Partial<Record<string, unknown>>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  queryClient.setQueryData(queryKeys.reservoirs(), reservoirs);
  queryClient.setQueryData(queryKeys.unemploymentMap(), unemployment);
  queryClient.setQueryData(queryKeys.registeredUnemployment(), registered);
  queryClient.setQueryData(queryKeys.weeklyRain(), rain);
  queryClient.setQueryData(queryKeys.riverFlow(), rivers);
  queryClient.setQueryData(queryKeys.airports(), airports);
  queryClient.setQueryData(queryKeys.earthquakes(), overrides?.earthquakes ?? earthquakes);
  return queryClient;
}

function renderTable(layer: MapTableLayer, onClose = vi.fn(), extra: { quakeDays?: 3 | 10 | 30; onQuakeDaysChange?: (days: 3 | 10 | 30) => void } = {}) {
  render(
    <QueryClientProvider client={client()}>
      <MemoryRouter>
        <MapTable layer={layer} open onClose={onClose} {...extra} />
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

  it("shows the registered unemployment of each province, with its changes, and the rate of the EPA", () => {
    const table = renderTable("paro");
    expect(within(table).getByText(/SEPE, noviembre de 2026/)).toBeInTheDocument();
    expect(within(table).getByText(/Encuesta de Población Activa, T3 2026/)).toBeInTheDocument();
    const rows = within(table).getAllByRole("row");
    expect(within(table).getByRole("button", { name: /Paro registrado \(nov 2026\)/ })).toBeInTheDocument();
    expect(cellsOf(rows[1])).toEqual(["Cádiz", "98.200", "−1,0 %", "−1,8 %", "15,4 %", "+5,2 puntos"]);
    expect(cellsOf(rows[2])).toEqual(["Madrid", "287.000", "0,0 %", "+2,5 %", "8,2 %", "−2,0 puntos"]);
    expect(cellsOf(rows[3])).toEqual(["Soria", "3010", "−1,4 %", "+17,3 %", "10,2 %", "igual"]);
    expect(cellsOf(rows[4])).toEqual(["España", "2,42 millones", "−0,2 %", "−0,3 %", "10,2 %", ""]);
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

  it("shows the passengers of every airport against a year earlier, with the source", () => {
    const table = renderTable("aeropuertos");
    expect(screen.getByRole("region", { name: "Pasajeros por aeropuerto" })).toHaveFocus();
    expect(within(table).getByText(/Fuente: Eurostat \(avia_paoa\), CC BY 4.0, junio de 2026/)).toBeInTheDocument();
    const rows = within(table).getAllByRole("row");
    expect(cellsOf(rows[0]).map((c) => c?.replace(/[^\p{L}\d ]/gu, ""))).toEqual(["Aeropuerto", "junio de 2026", "junio de 2025", "Variación"]);
    expect(cellsOf(rows[1])).toEqual(["Madrid-Barajas", "6.078.216", "5.820.426", "+4,4 %"]);
    expect(cellsOf(rows[2])).toEqual(["Valladolid", "9026", "3102", "+191 %"]);
    expect(cellsOf(rows[3])).toEqual(["Nuevo", "500", "sin dato", "sin dato"]);
    expect(cellsOf(rows[4])).toEqual(["Total", "6.087.242", "5.823.528", "+4,5 %"]);
    fireEvent.click(within(table).getByRole("button", { name: /Variación/ }));
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("Valladolid");
    expect(screen.getByText(/solo incluye los aeropuertos principales: 3 de los 46 de la red de Aena/)).toBeInTheDocument();
  });

  it("muestra los terremotos de los últimos días en UTC, con magnitud, profundidad y la fuente", () => {
    const table = renderTable("terremotos");
    expect(screen.getByRole("region", { name: "Terremotos de los últimos días" })).toHaveFocus();
    expect(within(table).getByText(/Fuente: Instituto Geográfico Nacional \(IGN\), CC BY 4\.0 \(Orden FOM\/2807\/2015\)/)).toBeInTheDocument();
    expect(within(table).getByText(/Actualizado por el IGN el 14\/12\/2026 15:08:01 UTC/)).toBeInTheDocument();
    const rows = within(table).getAllByRole("row");
    expect(cellsOf(rows[0]).map((c) => c?.replace(/[⇅▲▼]/g, ""))).toEqual(["Fecha y hora (UTC)", "Magnitud", "Profundidad", "Lugar"]);
    expect(cellsOf(rows[1])).toEqual(["14/12/2026 10:14:39 UTC", "1,5", "12 km", "NE DARRO.GR"]);
    expect(cellsOf(rows[2])).toEqual(["13/12/2026 22:00:00 UTC", "3,2", "22 km", "ATLÁNTICO-CANARIAS"]);
    fireEvent.click(within(table).getByRole("button", { name: /Magnitud/ }));
    expect(within(table).getAllByRole("row")[1]).toHaveTextContent("3,2");
  });

  it("permite cambiar el periodo en la tabla y no inventa ventanas que la fuente no traiga", () => {
    const onQuakeDaysChange = vi.fn();
    renderTable("terremotos", vi.fn(), { quakeDays: 3, onQuakeDaysChange });
    const [three, ten, thirty] = screen.getAllByRole("button", { name: /días/ });
    expect(three).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(ten);
    expect(onQuakeDaysChange).toHaveBeenCalledWith(10);
    expect(thirty).toBeEnabled();
  });

  it("no presenta una fuente vacía como ausencia de terremotos", () => {
    const empty = {
      ...earthquakes,
      updated: new Date().toISOString(),
      windows: {
        3: { days: 3, earthquakes: [], counts: { source: 0, invalid: 0, outside: 0, expired: 0, duplicates: 0 } },
      },
    };
    render(
      <QueryClientProvider client={client({ earthquakes: empty })}>
        <MemoryRouter>
          <MapTable layer="terremotos" open onClose={vi.fn()} quakeDays={30} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/no significa que no haya habido terremotos/)).toBeInTheDocument();
    expect(screen.getByText(/no envía ahora mismo la ventana de 30 días; se muestran los datos de 3 días/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "30 días" })[0]).toBeDisabled();
  });

  it("avisa cuando los datos del IGN son antiguos y cuando solo llega la hora de descarga", () => {
    const oldData = { ...earthquakes, updated: "2020-01-01T00:00:00.000Z", updatedFrom: "descarga" as const };
    render(
      <QueryClientProvider client={client({ earthquakes: oldData })}>
        <MemoryRouter>
          <MapTable layer="terremotos" open onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/más de 20 minutos\. Pueden faltar sismos recientes/);
    expect(screen.getAllByText(/Descargado el 01\/01\/2020 00:00:00 UTC \(el IGN no indica la hora de actualización\)/).length).toBeGreaterThan(0);
  });

  it("avisa cuando se muestran los últimos datos guardados porque falla el IGN", () => {
    const fallback = { ...earthquakes, fallback: { message: "El IGN respondió con un error (503)." } };
    render(
      <QueryClientProvider client={client({ earthquakes: fallback })}>
        <MemoryRouter>
          <MapTable layer="terremotos" open onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("status")).toHaveTextContent(/No se ha podido consultar al IGN \(El IGN respondió con un error \(503\)\)/);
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
  function renderHome(path = "/") {
    render(
      <QueryClientProvider client={client()}>
        <MemoryRouter initialEntries={[path]}>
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
    expect(screen.getByRole("region", { name: "Paro por provincias" })).toBeInTheDocument();
    expect(screen.getByText("Capa del mapa: paro. La tabla muestra ahora sus datos.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cerrar la tabla" }));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(toggle).toHaveFocus();
  });

  it("dibuja la capa de terremotos, cambia de periodo y la tabla muestra los mismos días", () => {
    renderHome("/?capa=terremotos");
    const map = screen.getByRole("group", { name: /Mapa de los terremotos/ });
    expect(map.querySelectorAll("g.cursor-pointer circle")).toHaveLength(2);
    expect(screen.getByText(/sismos en.*días/)).toHaveTextContent("2 sismos en 3 días");
    fireEvent.click(screen.getByRole("button", { name: "10 días" }));
    expect(screen.getByText(/sismos en.*días/)).toHaveTextContent("3 sismos en 10 días");
    expect(screen.getByRole("button", { name: "10 días" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: /tabla/i }));
    const region = screen.getByRole("region", { name: "Terremotos de los últimos días" });
    expect(within(region).getByRole("table")).toHaveTextContent("SE IBARGOITI.NA");
    expect(within(region).getByRole("table")).toHaveTextContent(/Sismos de los últimos 10 días/);
  });
});
