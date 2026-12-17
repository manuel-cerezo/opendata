// Tipos de lo que la web usa de scripts/electricidad.mjs (sus tests comprueban que coinciden las fuentes).
import type { SourceKey } from "../src/lib/api/electricidad";

export const SOURCES: { key: SourceKey; renewable: boolean; titles: string[] }[];
