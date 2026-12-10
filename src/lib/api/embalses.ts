import { ApiError, getJson } from "./client";

export interface Reservoir {
  id: number;
  slug: string;
  name: string;
  basin: string;
  lon: number;
  lat: number;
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
  /** How full the whole country was each week of the last ten years, 0–100, oldest first. */
  history: [date: string, percent: number][];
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
