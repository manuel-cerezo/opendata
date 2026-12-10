import { ApiError } from "./client";

export interface Reservoir {
  id: number;
  slug: string;
  name: string;
  basin: string;
  /** Volumes in hm³. */
  capacity: number;
  water: number;
  weekChange: number | null;
  yearAgo: number | null;
  tenYearMean: number | null;
}

export interface ReservoirSnapshot {
  /** ISO date of the bulletin. */
  date: string;
  totals: Pick<Reservoir, "capacity" | "water" | "weekChange" | "yearAgo" | "tenYearMean">;
  reservoirs: Reservoir[];
}

export interface WaterPoint {
  date: string;
  water: number;
}

const HISTORY_URL =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/Embalses_Total/FeatureServer/0/query";
/** Max rows the service returns per request. */
const PAGE = 2000;

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new ApiError(`No se pudieron cargar los datos (${res.status}).`, res.status);
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError || (err instanceof DOMException && err.name === "AbortError")) throw err;
    throw new ApiError("No se pudieron cargar los datos de embalses. Revisa tu conexión.");
  }
}

export function getReservoirs(signal?: AbortSignal): Promise<ReservoirSnapshot> {
  return getJson("/data/embalses.json", signal);
}

interface HistoryResponse {
  error?: { message: string };
  exceededTransferLimit?: boolean;
  features?: { attributes: { fecha: number; agua_actual: number | null } }[];
}

/** Weekly series of one reservoir since 1988, oldest first. */
export async function getReservoirHistory(id: number, signal?: AbortSignal): Promise<WaterPoint[]> {
  const points: WaterPoint[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const params = new URLSearchParams({
      where: `EMBALSE_ID=${id} AND agua_actual IS NOT NULL`,
      outFields: "fecha,agua_actual",
      orderByFields: "fecha",
      returnGeometry: "false",
      resultOffset: String(offset),
      resultRecordCount: String(PAGE),
      f: "json",
    });
    const body = await getJson<HistoryResponse>(`${HISTORY_URL}?${params}`, signal);
    // ArcGIS reports errors with a 200 status.
    if (body.error || !body.features) {
      throw new ApiError("El servicio del Ministerio no ha devuelto el histórico.");
    }
    for (const { attributes } of body.features) {
      points.push({
        date: new Date(attributes.fecha).toISOString().slice(0, 10),
        water: attributes.agua_actual!,
      });
    }
    if (!body.exceededTransferLimit || body.features.length === 0) return points;
  }
}
