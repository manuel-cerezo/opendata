import { getJson } from "./client";

/** Outline of one reservoir when full, drawn with north up (scripts/siluetas.mjs). */
export interface ReservoirShape {
  /** Code in the MITECO inventory; several when the bulletin adds up reservoirs that touch. */
  code: number | number[];
  /** Width and height of the drawing; the longer side is 400. */
  w: number;
  h: number;
  /** Kilometres along the longer side. */
  km: number;
  /** SVG path, filled even-odd. */
  d: string;
  /** The dam (the bulletin's point) in the drawing. */
  dam: [x: number, y: number];
  /** Distance from the dam that covers 0, 5, 10… 100 % of the surface. */
  r: number[];
}

export interface ReservoirShapes {
  source: { name: string; author: string; url: string; scale: string; updated: string };
  /** By reservoir slug; missing when no outline matched. */
  shapes: Record<string, ReservoirShape>;
}

export function getReservoirShapes(signal?: AbortSignal): Promise<ReservoirShapes> {
  return getJson("/data/siluetas.json", signal);
}
