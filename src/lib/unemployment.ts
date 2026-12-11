import { PROVINCES } from "@/constants/provinces";

// The unemployment layer of the map, shared by the map and its table.

const rateFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "10,2", without the sign of percent. */
export const formatRate = (rate: number) => rateFmt.format(rate);

export const provinceName = new Map(PROVINCES.map((p) => [p.code, p.name]));

/** Below this, in points, a province is at the average. */
const SAME = 0.05;

export function compareRate(points: number): string {
  if (Math.abs(points) < SAME) return "Es igual que la media.";
  return `Son ${rateFmt.format(Math.abs(points))} puntos ${points > 0 ? "más" : "menos"} que la media.`;
}

/** "+2,3 puntos", "−1,0 puntos" or "igual", against the average of Spain. */
export function formatPoints(points: number): string {
  if (Math.abs(points) < SAME) return "igual";
  return `${points > 0 ? "+" : "−"}${rateFmt.format(Math.abs(points))} puntos`;
}
