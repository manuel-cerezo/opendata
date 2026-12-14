import {
  SOURCE_URL,
  findSnapshotProblem,
  isInCanary,
  parseIgnSource,
  type Earthquake,
  type EarthquakeData,
  type EarthquakeWindow,
  type EarthquakeWindowDays,
} from "../../../scripts/terremotos.mjs";
import { ApiError, getJson } from "./client";

export type { Earthquake, EarthquakeData, EarthquakeWindow, EarthquakeWindowDays };
export { SOURCE_URL, isInCanary };

/** Datos normalizados del IGN; `fallback` solo aparece si se usa el respaldo guardado. */
export interface EarthquakeResult extends EarthquakeData {
  fallback?: { message: string };
}

const TIMEOUT_MS = 10_000;
const SNAPSHOT_URL = "/data/terremotos.json";

const isAbortError = (error: unknown) => typeof error === "object" && error !== null && (error as { name?: string }).name === "AbortError";

/** El recurso web del IGN no tiene documentación ni garantía: si cambia o falla, se avisa. */
async function fetchLive(signal?: AbortSignal): Promise<EarthquakeData> {
  if (signal?.aborted) throw new DOMException("Cancelado", "AbortError");
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    let response: Response;
    try {
      response = await fetch(SOURCE_URL, { signal: controller.signal, cache: "no-store" });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError(timedOut ? "El IGN tardó demasiado en responder." : "No se pudo conectar con el IGN.");
    }
    if (!response.ok) throw new ApiError(`El IGN respondió con un error (${response.status}).`);
    const text = await response.text();
    try {
      return parseIgnSource(text, { lastModified: response.headers.get("last-modified"), now: Date.now() });
    } catch {
      throw new ApiError("El IGN no devuelve los terremotos en el formato esperado.");
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

async function fetchSnapshot(signal?: AbortSignal): Promise<EarthquakeData> {
  const snapshot = await getJson<EarthquakeData>(SNAPSHOT_URL, signal);
  const problem = findSnapshotProblem(snapshot);
  if (problem) throw new ApiError(`El fichero de respaldo de terremotos no es válido: ${problem}.`);
  return snapshot;
}

/**
 * Terremotos de los últimos 3, 10 y 30 días, en directo desde el IGN (con CORS abierto).
 * Si el IGN no responde, se muestran los últimos datos guardados, marcados como tales
 * para quien los lee; si tampoco hay respaldo, se propaga el error.
 */
export async function getEarthquakes(signal?: AbortSignal): Promise<EarthquakeResult> {
  let liveError: unknown;
  try {
    return await fetchLive(signal);
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    liveError = error;
  }
  try {
    const snapshot = await fetchSnapshot(signal);
    const message = liveError instanceof Error ? liveError.message : "No se pudo conectar con el IGN.";
    return { ...snapshot, fallback: { message } };
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    throw liveError ?? error;
  }
}
