import type { CipajData } from "@/lib/cipaj";
import { getJson } from "./client";

/** Los anuncios del CIPAJ (public/data/cipaj.json, npm run cipaj). */
export function getCipajAds(signal?: AbortSignal): Promise<CipajData> {
  return getJson("/data/cipaj.json", signal);
}
