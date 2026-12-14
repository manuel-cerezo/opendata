import type { TenerifeWorks, WorksTotal } from "./api/captaciones";
import { formatNumber } from "./format";
import { projectCanary, roundDot } from "./spainMap";

/** Litres per second kept up for a whole year, in cubic hectometres. */
export const HM3_PER_YEAR = (365 * 24 * 3600) / 1e9;

/** 4276 → "4300": hundreds are as precise as these averages deserve. */
export const roundFlow = (flow: number) => formatNumber(flow >= 1000 ? Math.round(flow / 100) * 100 : Math.round(flow / 10) * 10);

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
/** "2025-08" → "agosto de 2025". */
export const monthName = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} de ${month.slice(0, 4)}`;

/** The last year with data for both kinds. */
export function lastCommonYear(works: TenerifeWorks): number {
  const wells = new Set(works.totals.pozos.map((t) => t.year));
  return Math.max(...works.totals.galerias.map((t) => t.year).filter((y) => wells.has(y)));
}

const at = (totals: WorksTotal[], year: number) => totals.find((t) => t.year === year)!;

function change(from: number, to: number): string {
  const percent = Math.round((100 * (to - from)) / from);
  if (percent === 0) return "lo mismo";
  return `un ${Math.abs(percent)} % ${percent < 0 ? "menos" : "más"}`;
}

/** What the chart says, in a few sentences with round figures. */
export function worksSummary(works: TenerifeWorks): string[] {
  const year = lastCommonYear(works);
  const galleries = at(works.totals.galerias, year);
  const wells = at(works.totals.pozos, year);
  const total = galleries.flow + wells.flow;
  const firstGalleries = works.totals.galerias[0];
  const peak = works.totals.pozos.reduce((a, b) => (b.flow > a.flow ? b : a));
  const wellsText =
    peak.year === year
      ? `Los pozos nunca habían sacado tanta agua como en ${year}.`
      : `Los pozos llegaron a su máximo en ${peak.year}, con unos ${roundFlow(peak.flow)} l/s, y en ${year} sacaban unos ${roundFlow(wells.flow)}.`;
  return [
    `En ${year}, las ${formatNumber(galleries.working)} galerías y los ${formatNumber(wells.working)} pozos que daban agua sacaban, de media, ` +
      `unos ${roundFlow(total)} litros por segundo: unos ${formatNumber(Math.round(total * HM3_PER_YEAR))} hm³ en un año.`,
    `Las galerías dan ${change(firstGalleries.flow, galleries.flow)} que en ${firstGalleries.year}. ${wellsText}`,
  ];
}

export type WorkKind = "galeria" | "pozo" | "manantial";

export interface WorkDot {
  kind: WorkKind;
  x: number;
  y: number;
  radius: number;
  /** Gave water in the last year. Springs have no flow in the inventory. */
  flowing: boolean;
}

/** Dots in the coordinates of the Canary inset, with areas to scale; the largest first, so the small ones stay visible. */
export function workDots(works: TenerifeWorks): WorkDot[] {
  const flowDot = (kind: WorkKind) => ([lon, lat, flow]: [number, number, number | null]): WorkDot => {
    const flowing = (flow ?? 0) > 0;
    return roundDot({ kind, ...projectCanary({ lon, lat }), flowing, radius: flowing ? 0.05 + Math.sqrt(flow!) * 0.016 : 0.035 }, 3);
  };
  return [
    ...works.points.galerias.map(flowDot("galeria")),
    ...works.points.pozos.map(flowDot("pozo")),
    ...works.points.manantiales.map(([lon, lat]): WorkDot => roundDot({ kind: "manantial", ...projectCanary({ lon, lat }), flowing: false, radius: 0.045 }, 3)),
  ].sort((a, b) => b.radius - a.radius);
}
