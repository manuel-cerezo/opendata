import type { RiverStation } from "./api/rios";
import { project } from "./spainMap";

/** How the flow of a river compares with the usual of those dates. */
export type FlowClass = "muchLess" | "less" | "normal" | "more" | "much";

export const FLOW_CLASSES: { key: FlowClass; label: string; color: string }[] = [
  { key: "muchLess", label: "Menos de la mitad", color: "var(--ramp-4)" },
  { key: "less", label: "Menos de lo normal", color: "var(--ramp-2)" },
  { key: "normal", label: "Lo normal", color: "var(--surface)" },
  { key: "more", label: "Más de lo normal", color: "var(--water)" },
  { key: "much", label: "El doble o más", color: "var(--water-line)" },
];

/** Stations without data this week: grey and dashed, but on the map. */
export const NO_DATA_COLOR = "var(--neighbour)";

/** Below this, in m³/s, a difference is not worth telling apart: a dry stream is still dry. */
const TOLERANCE = 0.1;

export function flowClass({ flow, normal }: Pick<RiverStation, "flow" | "normal">): FlowClass | null {
  if (flow === null || normal === null) return null;
  if (Math.abs(flow - normal) < TOLERANCE) return "normal";
  const ratio = flow / Math.max(normal, TOLERANCE);
  if (ratio < 0.5) return "muchLess";
  if (ratio < 0.8) return "less";
  if (ratio <= 1.25) return "normal";
  return ratio < 2 ? "more" : "much";
}

export const flowColor = (station: RiverStation) =>
  FLOW_CLASSES.find((c) => c.key === flowClass(station))?.color ?? NO_DATA_COLOR;

const twoDecimals = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
const oneDecimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

/** Decimals only where they matter: 0,21 m³/s, 5,8 m³/s but 898 m³/s. */
export function formatFlow(flow: number): string {
  const format = flow < 1 ? twoDecimals : flow < 10 ? oneDecimal : whole;
  return `${format.format(flow)} m³/s`;
}

/** "Lleva el doble de lo normal", in a sentence that follows the flow of the week. */
export function compareFlow(station: Pick<RiverStation, "flow" | "normal">): string {
  const { flow, normal } = station;
  const usual = normal === null ? "" : `en estas fechas suele llevar ${formatFlow(normal)}`;
  if (flow === null) return normal === null ? "Esta semana no ha dado dato." : `Esta semana no ha dado dato; ${usual}.`;
  if (normal === null) return "No hay bastantes años para saber qué es lo normal.";
  switch (flowClass(station)) {
    case "normal":
      return `Es lo habitual: ${usual}.`;
    case "less":
      return `Lleva menos agua de lo normal: ${usual}.`;
    case "muchLess":
      return flow === 0 ? `Va seco, y ${usual}.` : `Lleva menos de la mitad de lo normal: ${usual}.`;
    case "more":
      return `Lleva más agua de lo normal: ${usual}.`;
    default: {
      const times = Math.round(flow / Math.max(normal, TOLERANCE));
      const amount = times === 2 ? "Lleva el doble de lo normal" : times === 3 ? "Lleva el triple de lo normal" : `Lleva unas ${times} veces lo normal`;
      return `${amount}: ${usual}.`;
    }
  }
}

export interface RiverDot {
  station: RiverStation;
  x: number;
  y: number;
  radius: number;
}

/**
 * One circle per station, growing slowly with the flow (from a stream to the
 * Tajo there are four orders of magnitude), the largest first so that small
 * ones end up on top.
 */
export function riverDots(stations: RiverStation[]): RiverDot[] {
  return stations
    .map((station) => ({
      station,
      ...project(station),
      radius: station.flow === null ? 3 : 2.5 + Math.log10(1 + station.flow) * 1.6,
    }))
    .sort((a, b) => b.radius - a.radius);
}
