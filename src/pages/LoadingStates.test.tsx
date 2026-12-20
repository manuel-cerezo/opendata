import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { DatasetSummary } from "@/lib/api/types";
import type { CatalogStats } from "@/lib/api/aggregations";
import CatalogoPage from "./CatalogoPage";
import DatasetsPage from "./DatasetsPage";
import DataGobPage from "./DataGobPage";

// What each hook of datos.gob.es answers in every test.
type Result = { data?: unknown; isError?: boolean; isPending?: boolean; error?: Error };
const state: { datasets: Result; names: Result; stats: Result } = { datasets: {}, names: {}, stats: {} };

function result({ data, isError = false, isPending = data === undefined && !isError, error }: Result) {
  return { data, isError, isPending, isLoading: isPending, error, isPlaceholderData: false, refetch: vi.fn() };
}

vi.mock("@/lib/queries", () => ({
  useDatasets: () => result(state.datasets),
  usePublisherNames: () => result(state.names),
  useCatalogStats: () => result(state.stats),
}));
// The charts need a real canvas: a box stands in for them.
vi.mock("@/lib/lazyChart", () => ({ lazyChart: () => () => <div data-testid="grafico" /> }));

const dataset = (i: number): DatasetSummary => ({
  id: `conjunto-${i}`,
  uri: `https://datos.gob.es/catalogo/conjunto-${i}`,
  title: `Conjunto ${i}`,
  description: "Descripción.",
  sectors: ["medio-ambiente"],
  formats: ["CSV"],
  keywords: [],
  publisherCode: "L01281317",
  publisherUri: null,
  issued: "2026-01-07T00:00:00.000Z",
  modified: null,
  year: 2026,
  distributionCount: 1,
});
const page = (n: number) => ({ items: Array.from({ length: n }, (_, i) => dataset(i)), hasNext: true });

const stats: CatalogStats = {
  sampleSize: 500,
  totalDistributions: 1800,
  uniquePublishers: 90,
  uniqueFormats: 30,
  bySector: [{ key: "medio-ambiente", label: "Medio ambiente", value: 50 }],
  byFormat: [{ key: "CSV", label: "CSV", value: 300 }],
  byPublisher: [{ key: "L01281317", label: "L01281317", value: 40 }],
  byYear: [{ key: "2026", label: "2026", value: 100 }],
};

function show(element: React.ReactNode) {
  return render(<MemoryRouter>{element}</MemoryRouter>);
}

const busy = (container: HTMLElement) => container.querySelectorAll('[aria-busy="true"]');

beforeEach(() => {
  state.datasets = {};
  state.names = {};
  state.stats = {};
});

describe("Catálogo, «Lo último»", () => {
  it("mientras carga enseña seis filas de esqueleto", () => {
    const { container } = show(<CatalogoPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Buscando lo último…");
    expect(busy(container)).toHaveLength(1);
    expect(busy(container)[0].querySelectorAll("li")).toHaveLength(6);
  });

  it("cuando llegan los datos, los cambia por los conjuntos", () => {
    state.datasets = { data: page(10) };
    state.names = { data: { L01281317: "Ayuntamiento de Madrid" } };
    const { container } = show(<CatalogoPage />);
    expect(busy(container)).toHaveLength(0);
    expect(screen.getByText("Conjunto 0")).toBeInTheDocument();
    expect(screen.getAllByText("Ayuntamiento de Madrid")).toHaveLength(6);
  });

  it("guarda el hueco del organismo mientras se resuelve su nombre", () => {
    state.datasets = { data: page(6) };
    const link = within(show(<CatalogoPage />).container).getByText("Conjunto 0").closest("a")!;
    expect(link.querySelector(".sv-skeleton__text")).not.toBeNull();
  });

  it("si falla, mantiene el aviso de siempre", () => {
    state.datasets = { isError: true };
    const { container } = show(<CatalogoPage />);
    expect(screen.getByText("Ahora mismo datos.gob.es no responde.")).toBeInTheDocument();
    expect(busy(container)).toHaveLength(0);
  });
});

describe("Conjuntos de datos", () => {
  it("mientras carga enseña una página entera de tarjetas y la paginación", () => {
    const { container } = show(<DatasetsPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Buscando conjuntos…");
    expect(busy(container)[0].querySelectorAll(".sv-card--panel")).toHaveLength(20);
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  it("si falla, enseña el error con su botón y sin esqueleto", () => {
    state.datasets = { isError: true, error: new Error("Sin conexión") };
    const { container } = show(<DatasetsPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Sin conexión");
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(busy(container)).toHaveLength(0);
  });

  it("cuando llegan los datos, enseña las tarjetas", () => {
    state.datasets = { data: page(3) };
    const { container } = show(<DatasetsPage />);
    expect(busy(container)).toHaveLength(0);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeEnabled();
  });
});

describe("datos.gob.es", () => {
  it("mientras analiza el catálogo ya pinta las secciones, con esqueletos", () => {
    const { container } = show(<DataGobPage />);
    expect(screen.getAllByRole("status")[0]).toHaveTextContent("Analizando el catálogo…");
    for (const title of ["Resumen", "Por sector temático", "Por formato", "Organismos publicadores", "Evolución temporal", "Conjuntos recientes"]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
    expect(screen.getByText("Conjuntos en la muestra")).toBeInTheDocument();
    expect(container.querySelector("#recientes [aria-busy=\"true\"]")?.querySelectorAll(".sv-card--panel")).toHaveLength(6);
    expect(screen.queryByTestId("grafico")).toBeNull();
    expect(container.querySelector(".sv-spinner")).toBeNull();
  });

  it("con los datos, cambia los esqueletos por cifras y gráficos", () => {
    state.stats = { data: stats };
    state.datasets = { data: page(6) };
    state.names = { data: { L01281317: "Ayuntamiento de Madrid" } };
    const { container } = show(<DataGobPage />);
    expect(busy(container)).toHaveLength(0);
    expect(screen.getByText(/^1\.?800$/)).toBeInTheDocument();
    expect(screen.getAllByTestId("grafico")).toHaveLength(4);
  });

  it("el ranking guarda la línea del código mientras llegan los nombres", () => {
    state.stats = { data: stats };
    state.datasets = { data: page(6) };
    show(<DataGobPage />);
    const row = screen.getByRole("link", { name: /40 conjuntos/ });
    expect(within(row).getByText("L01281317")).toHaveClass("text-xs");
    expect(row.querySelector(".sv-skeleton__text")).not.toBeNull();
  });

  it("si falla, enseña el error y nada más", () => {
    state.stats = { isError: true, error: new Error("Sin conexión") };
    const { container } = show(<DataGobPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Sin conexión");
    expect(screen.queryByRole("heading", { level: 2, name: "Resumen" })).toBeNull();
    expect(busy(container)).toHaveLength(0);
  });
});
