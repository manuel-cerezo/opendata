import { CAPITALS } from "@/constants/capitals";
import { ApiError, getJson } from "./client";

export interface RainForecast {
  /** ISO dates, from today on. */
  days: string[];
  /** Litres per square metre each day, by INE code of the province. */
  provinces: Record<string, number[]>;
}

const URL_BASE = "https://api.open-meteo.com/v1/forecast";
const DAYS = 7;

interface Forecast {
  daily: { time: string[]; precipitation_sum: (number | null)[] };
}

/** Rain expected this week in the capital of every province, from Open-Meteo. */
export async function getRainForecast(signal?: AbortSignal): Promise<RainForecast> {
  const capitals = Object.entries(CAPITALS);
  const params = new URLSearchParams({
    latitude: capitals.map(([, c]) => c.lat).join(","),
    longitude: capitals.map(([, c]) => c.lon).join(","),
    daily: "precipitation_sum",
    timezone: "Europe/Madrid",
    forecast_days: String(DAYS),
  });
  // One forecast per place, in the same order.
  const forecasts = await getJson<Forecast[]>(`${URL_BASE}?${params}`, signal);
  if (forecasts.length !== capitals.length) throw new ApiError("La previsión ha llegado incompleta.");
  return {
    days: forecasts[0].daily.time,
    provinces: Object.fromEntries(
      capitals.map(([code], i) => [code, forecasts[i].daily.precipitation_sum.map((mm) => mm ?? 0)]),
    ),
  };
}
