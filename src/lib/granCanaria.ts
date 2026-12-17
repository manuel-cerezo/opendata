import type { GranCanariaDams } from "./api/presasGranCanaria";
import type { IslandZone } from "./islands";

export const GRAN_CANARIA = "gran-canaria";

const hm3 = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** m³ → «6,14» hm³. */
export const formatDamVolume = (m3: number) => hm3.format(m3 / 1e6);

/** «noviembre de 2026». */
export const monthText = (month: string) =>
  new Date(`${month}-01T12:00:00Z`).toLocaleDateString("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });

/** The seven dams of the Consejo together, in %, at the end of the last month; null for any other place. */
export function damsPercent(data: GranCanariaDams | undefined, zone: IslandZone): number | null {
  if (zone.slug !== GRAN_CANARIA || !data) return null;
  const capacity = data.reservoirs.reduce((sum, r) => sum + r.capacity, 0);
  return capacity ? (data.reservoirs.reduce((sum, r) => sum + r.volume, 0) / capacity) * 100 : null;
}

/** The same month a year before, if the workbook has it. */
export function yearBefore(data: GranCanariaDams) {
  const [year, month] = data.month.split("-");
  return data.months.find((m) => m.month === `${Number(year) - 1}-${month}`) ?? null;
}

/** «Las 7 presas del Consejo Insular de Aguas de Gran Canaria estaban al 58 % a finales de noviembre de 2026.» */
export function damsSummary(data: GranCanariaDams | undefined, zone: IslandZone): string | null {
  const percent = damsPercent(data, zone);
  if (!data || percent === null) return null;
  return `Las ${data.reservoirs.length} presas del Consejo Insular de Aguas de ${zone.name} estaban al ${Math.round(percent)} % a finales de ${monthText(data.month)}.`;
}
