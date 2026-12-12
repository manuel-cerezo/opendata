import { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lazyChart } from "./lazyChart";
import { importWithReload, lazyWithReload } from "./lazyWithReload";

vi.mock("./analytics", () => ({ trackError: vi.fn() }));

const reload = vi.fn();
const realLocation = window.location;
const staleChunk = () => new Error("Failed to fetch dynamically imported module: /assets/HistoryChart-old.js");

beforeEach(() => {
  sessionStorage.clear();
  reload.mockReset();
  Object.defineProperty(window, "location", { configurable: true, value: { ...realLocation, reload } });
});

afterEach(() => {
  Object.defineProperty(window, "location", { configurable: true, value: realLocation });
  vi.useRealTimers();
});

/** Resolves when the promise settles, or with "pending" if it does not within a tick. */
async function settle<T>(promise: Promise<T>) {
  const pending = Symbol("pending");
  const result = await Promise.race([
    promise.then((value) => ({ value }), (error: unknown) => ({ error })),
    new Promise<typeof pending>((resolve) => setTimeout(() => resolve(pending), 0)),
  ]);
  return result === pending ? "pending" : result;
}

describe("importWithReload", () => {
  it("returns the module and does not reload when the import works", async () => {
    await expect(importWithReload(() => Promise.resolve({ ok: true }))).resolves.toEqual({ ok: true });
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads once and stays pending when a chunk fails to load", async () => {
    const result = await settle(importWithReload(() => Promise.reject(staleChunk())));
    expect(result).toBe("pending");
    expect(reload).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("chunk-reload-ts")).not.toBeNull();
  });

  it("does not loop: right after a reload, a new failure is thrown", async () => {
    await settle(importWithReload(() => Promise.reject(staleChunk())));
    const second = await settle(importWithReload(() => Promise.reject(staleChunk())));
    expect(second).toEqual({ error: expect.objectContaining({ message: expect.stringContaining("dynamically imported") }) });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("reloads again for a later deploy, once the guard has expired", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-12T10:00:00Z"));
    await settle(importWithReload(() => Promise.reject(staleChunk())));
    vi.setSystemTime(new Date("2026-12-12T11:00:00Z"));
    await settle(importWithReload(() => Promise.reject(staleChunk())));
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("does not reload without sessionStorage, as nothing would stop a loop", async () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const result = await settle(importWithReload(() => Promise.reject(staleChunk())));
    expect(result).toHaveProperty("error");
    expect(reload).not.toHaveBeenCalled();
    getItem.mockRestore();
  });
});

describe("lazyWithReload", () => {
  it("reloads once when a page chunk is stale", async () => {
    const { load } = lazyWithReload(() => Promise.reject(staleChunk()));
    expect(await settle(load())).toBe("pending");
    expect(reload).toHaveBeenCalledTimes(1);
  });
});

describe("lazyChart", () => {
  const Chart = ({ name }: { name: string }) => <p>Gráfico de {name}</p>;

  function renderChart(LazyChart: ReturnType<typeof lazyChart<typeof Chart>>) {
    return render(
      <main>
        <h1>Alcántara</h1>
        <Suspense fallback={<p>Cargando…</p>}>
          <LazyChart name="Alcántara" />
        </Suspense>
      </main>,
    );
  }

  it("renders the chart when its chunk loads", async () => {
    renderChart(lazyChart(() => Promise.resolve({ default: Chart })));
    expect(await screen.findByText("Gráfico de Alcántara")).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads once and keeps the fallback when the chunk is stale", async () => {
    renderChart(lazyChart<typeof Chart>(() => Promise.reject(staleChunk())));
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Cargando…")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("after the reload, a new failure shows a notice instead of looping or breaking the page", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const factory = vi.fn(() => Promise.reject(staleChunk()));

    // First visit: the chunk is stale, so the page reloads.
    const first = renderChart(lazyChart<typeof Chart>(factory));
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(reload).toHaveBeenCalledTimes(1);

    // After the reload (a fresh module graph), the chunk still fails.
    first.unmount();
    renderChart(lazyChart<typeof Chart>(factory));

    expect(await screen.findByRole("alert")).toHaveTextContent("No se ha podido cargar el gráfico");
    expect(screen.getByRole("heading", { name: "Alcántara" })).toBeInTheDocument();
    expect(reload).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Recargar" }));
    expect(reload).toHaveBeenCalledTimes(2);
    consoleError.mockRestore();
  });
});
