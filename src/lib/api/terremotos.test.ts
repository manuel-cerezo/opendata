import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getEarthquakes, SOURCE_URL } from "./terremotos";

const snapshot = JSON.parse(readFileSync("public/data/terremotos.json", "utf8"));
const body =
  'var dias3 = {"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[-3.6,37.1]},"properties":{"evid":"es1","mag":"1.5","magtype":"mbLg","depth":"12","fecha":"2026-12-14 10:14:39","fechalocal":"2026-12-14 11:14:39","loc":"NE DARRO.GR","intensidad":"  ","tipoint":" "}}]};\nvar dias10 = {"type":"FeatureCollection","features":[]};\nvar dias30 = {"type":"FeatureCollection","features":[]};';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("getEarthquakes", () => {
  it("consulta el recurso del IGN y usa su Last-Modified", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(body, { status: 200, headers: { "last-modified": "Mon, 14 Dec 2026 15:08:01 GMT" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const data = await getEarthquakes();
    expect(fetchMock).toHaveBeenCalledWith(SOURCE_URL, expect.objectContaining({ cache: "no-store" }));
    expect(data.updated).toBe("2026-12-14T15:08:01.000Z");
    expect(data.updatedFrom).toBe("ign");
    expect(data.fallback).toBeUndefined();
    expect(data.windows[3]!.earthquakes).toHaveLength(1);
    expect(data.windows[3]!.earthquakes[0].magnitude).toBe(1.5);
  });

  it("si el IGN falla, muestra el respaldo guardado y lo marca", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === SOURCE_URL) return new Response("no", { status: 503 });
      return new Response(JSON.stringify(snapshot), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const data = await getEarthquakes();
    expect(data.fallback?.message).toMatch(/error \(503\)/);
    expect(data.updated).toBe(snapshot.updated);
    expect(data.windows[3]!.earthquakes.length).toBeGreaterThan(0);
  });

  it("si el formato del IGN cambia, avisa y recurre al respaldo", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === SOURCE_URL) return new Response("<html>otra web</html>", { status: 200 });
      return new Response(JSON.stringify(snapshot), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const data = await getEarthquakes();
    expect(data.fallback?.message).toMatch(/formato esperado/);
  });

  it("si tampoco hay respaldo válido, propaga el error del IGN", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === SOURCE_URL) return new Response("no", { status: 500 });
      return new Response("{}", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(getEarthquakes()).rejects.toThrow(/error \(500\)/);
  });

  it("respeta una cancelación externa sin recurrir al respaldo", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchMock = vi.fn().mockRejectedValue(new DOMException("abortado", "AbortError"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(getEarthquakes(controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
