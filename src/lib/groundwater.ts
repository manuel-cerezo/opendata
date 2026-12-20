import type { Groundwater, GroundwaterLevel, Piezometer } from "./api/subterraneas";

/** The warm end of the diverging scale below normal, blues above, as the rain and the rivers. */
export const LEVELS: { key: GroundwaterLevel; label: string; color: string }[] = [
  { key: "bajo", label: "Por debajo de lo normal", color: "var(--sv-diverging-5)" },
  { key: "normal", label: "Lo normal", color: "var(--water-area)" },
  { key: "alto", label: "Por encima de lo normal", color: "var(--water-line)" },
];

export const NO_DATA_COLOR = "var(--neighbour)";

export interface LevelCount {
  bajo: number;
  normal: number;
  alto: number;
  /** Without data this month. */
  none: number;
  /** With data. */
  measured: number;
  total: number;
}

export function countLevels(stations: Piezometer[]): LevelCount {
  const count: LevelCount = { bajo: 0, normal: 0, alto: 0, none: 0, measured: 0, total: stations.length };
  for (const s of stations) {
    if (s.level) {
      count[s.level]++;
      count.measured++;
    } else count.none++;
  }
  return count;
}

export interface BasinGroundwater extends LevelCount {
  basin: string;
  basinCode: string;
  /** Last month any of its piezometers was measured. */
  lastMonth: string | null;
}

/** One row per river basin district, from north-west to east as the Ministry orders them. */
export function groundwaterByBasin(stations: Piezometer[]): BasinGroundwater[] {
  const groups = new Map<string, Piezometer[]>();
  for (const s of stations) groups.set(s.basinCode, [...(groups.get(s.basinCode) ?? []), s]);
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([basinCode, list]) => ({
      basin: list[0].basin,
      basinCode,
      lastMonth: list.map((s) => s.lastMonth).filter((m): m is string => m !== null).sort().at(-1) ?? null,
      ...countLevels(list),
    }));
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-08" -> "agosto de 2026"; without the year, "agosto". */
export function formatMonth(month: string, withYear = true): string {
  const [year, m] = month.split("-").map(Number);
  const name = MONTHS[m - 1] ?? month;
  return withYear ? `${name} de ${year}` : name;
}

/** "27 de los 44 piezómetros que dieron dato estaban por debajo de lo normal…" */
export function groundwaterSummary({ month, stations }: Groundwater): string {
  const c = countLevels(stations);
  if (c.measured === 0) return `En ${formatMonth(month)} ningún piezómetro dio dato.`;
  const parts = [`${c.normal} en lo normal`, `${c.alto} por encima`].join(" y ");
  return (
    `En ${formatMonth(month)}, ${c.bajo} de los ${c.measured} piezómetros que dieron dato ` +
    `estaban por debajo de lo normal, ${parts}.`
  );
}

/** "26 bajaban respecto a los dos meses anteriores y 8 subían." */
export function trendSummary(stations: Piezometer[]): string | null {
  const down = stations.filter((s) => s.trend === "baja").length;
  const up = stations.filter((s) => s.trend === "sube").length;
  if (down + up === 0) return null;
  const side = (n: number, verb: string) => `${n === 1 ? "uno" : n} ${verb}${n === 1 ? "" : "n"}`;
  return `Frente a los dos meses anteriores, ${side(down, "bajaba")} y ${side(up, "subía")}.`;
}

/** "4 de 6 por debajo"; for a basin without data, since when. */
export function basinText(basin: BasinGroundwater, month: string): string {
  if (basin.measured === 0) {
    return basin.lastMonth ? `Sin dato desde ${formatMonth(basin.lastMonth, basin.lastMonth.slice(0, 4) !== month.slice(0, 4))}` : "Sin dato";
  }
  const missing = basin.none > 0 ? ` (${basin.none} sin dato)` : "";
  return `${basin.bajo} de ${basin.measured} por debajo${missing}`;
}
