import type { Scarcity, ScarcityDistrict, ScarcityScenario, ScarcityUnit } from "./api/escasez";
import { formatMonth } from "./groundwater";
import type { IslandZone } from "./islands";

/** From normal to the worst, as the report orders them. Colours of index.css. */
export const SCENARIOS: { key: ScarcityScenario; label: string; color: string }[] = [
  { key: "normalidad", label: "Normalidad", color: "var(--scarcity-0)" },
  { key: "prealerta", label: "Prealerta", color: "var(--scarcity-1)" },
  { key: "alerta", label: "Alerta", color: "var(--scarcity-2)" },
  { key: "emergencia", label: "Emergencia", color: "var(--scarcity-3)" },
];

export const scenarioInfo = (key: ScarcityScenario) => SCENARIOS.find((s) => s.key === key)!;

/** "31 de octubre de 2026", the same wherever the reader is. */
export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "0,24" */
export const formatIndex = (value: number) => value.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export type ScenarioCount = Record<ScarcityScenario, number>;

export function countScenarios(units: ScarcityUnit[]): ScenarioCount {
  const count: ScenarioCount = { normalidad: 0, prealerta: 0, alerta: 0, emergencia: 0 };
  for (const u of units) count[u.scenario]++;
  return count;
}

/** The district of a basin of the reservoirs, if the report covers it (the regions' own basins are not). */
export const districtOfBasin = (data: Scarcity, basin: string) => data.districts.find((d) => d.name === basin) ?? null;

/** Ceuta and Melilla are districts of the report, with one unit each. */
export const districtOfIsland = (data: Scarcity, zone: IslandZone) =>
  data.districts.find((d) => d.code === `ES${zone.code}`) ?? null;

const was = (n: number) => (n === 1 ? "estaba" : "estaban");

/** "3 en emergencia, 2 en alerta y 5 en prealerta"; with `verb`, "3 estaban en emergencia…". Null if all are normal. */
export function worseText(count: ScenarioCount, verb = false): string | null {
  const parts = (["emergencia", "alerta", "prealerta"] as const)
    .filter((k) => count[k] > 0)
    .map((k, i) => `${count[k]} ${verb && i === 0 ? `${was(count[k])} ` : ""}en ${k}`);
  if (!parts.length) return null;
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`;
}

/** "A 31 de octubre de 2026, de las 129 zonas, 8 estaban en emergencia y 13 en alerta…" */
export function scarcitySummary({ date, districts }: Scarcity): string {
  const units = districts.flatMap((d) => d.units);
  const c = countScenarios(units);
  const start = `A ${longDate(date)}, de las ${units.length} zonas`;
  const rest = `${c.prealerta} ${was(c.prealerta)} en prealerta y ${c.normalidad}, en normalidad`;
  if (c.emergencia + c.alerta === 0) return `${start}, ninguna estaba en alerta ni en emergencia: ${rest}.`;
  return `${start}, ${worseText({ ...c, prealerta: 0 }, true)}. De las demás, ${rest}.`;
}

/** Text of a district: "A 31 de octubre de 2026, de sus 18 zonas, 3 estaban en emergencia…" */
export function districtSummary(district: ScarcityDistrict, date: string): string {
  const { units } = district;
  const when = `A ${longDate(date)}`;
  if (units.length === 1) return `${when}, ${district.name} estaba en ${units[0].scenario}.`;
  const worse = worseText(countScenarios(units), true);
  if (!worse) return `${when}, sus ${units.length} zonas estaban en normalidad.`;
  return `${when}, de sus ${units.length} zonas, ${worse}. Las demás, en normalidad.`;
}

/** Short text of a district in the list: the worst it has, or "Todas en normalidad". */
export function districtShort(district: ScarcityDistrict): string {
  const c = countScenarios(district.units);
  const worst = c.emergencia + c.alerta > 0 ? { ...c, prealerta: 0 } : c;
  return worseText(worst) ?? (district.units.length === 1 ? "En normalidad" : "Todas en normalidad");
}

/** Since when a unit is in its scenario: "desde septiembre"; "todo el año" if all the months of the report. */
export function sinceText(unit: ScarcityUnit, months: string[]): string {
  const last = unit.scenarios.at(-1);
  let first = unit.scenarios.length - 1;
  while (first > 0 && unit.scenarios[first - 1] === last) first--;
  if (first === 0) return "todo el año";
  const month = months[first];
  return `desde ${formatMonth(month, month.slice(0, 4) !== months.at(-1)!.slice(0, 4))}`;
}

/** Units sorted from the worst scenario to normal, and by index within each. */
export const worstFirst = (units: ScarcityUnit[]) =>
  [...units].sort(
    (a, b) =>
      SCENARIOS.findIndex((s) => s.key === b.scenario) - SCENARIOS.findIndex((s) => s.key === a.scenario) || a.index - b.index,
  );

