import type { Electricity, ElectricityWeek, SourceKey } from "./api/electricidad";
import { weekText } from "./hidraulica";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";

// Where the electricity of Spain comes from, week by week (OD-47).

export const ELECTRICITY_PATH = "/electricidad";

export interface Source {
  key: SourceKey;
  label: string;
  /** To write about it: «la eólica». */
  the: string;
  renewable: boolean;
  /** A colour of index.css. */
  color: string;
}

/** In the order of scripts/electricidad.mjs: the renewables first. */
export const SOURCES: Source[] = [
  { key: "eolica", label: "Eólica", the: "la eólica", renewable: true, color: "var(--source-wind)" },
  { key: "solar", label: "Solar", the: "la solar", renewable: true, color: "var(--source-solar)" },
  { key: "hidraulica", label: "Hidráulica", the: "la hidráulica", renewable: true, color: "var(--source-hydro)" },
  {
    key: "otrasRenovables",
    label: "Otras renovables",
    the: "otras renovables",
    renewable: true,
    color: "var(--source-other-renewable)",
  },
  { key: "nuclear", label: "Nuclear", the: "la nuclear", renewable: false, color: "var(--source-nuclear)" },
  {
    key: "cicloCombinado",
    label: "Ciclo combinado (gas)",
    the: "el ciclo combinado, con gas",
    renewable: false,
    color: "var(--source-gas)",
  },
  { key: "cogeneracion", label: "Cogeneración", the: "la cogeneración", renewable: false, color: "var(--source-cogeneration)" },
  {
    key: "otrasNoRenovables",
    label: "Carbón y otras",
    the: "el carbón y otras",
    renewable: false,
    color: "var(--source-other)",
  },
];

/** Percentage of the week's electricity that came from each source. */
export function shareOf(week: Pick<ElectricityWeek, "mix" | "total">, key: SourceKey): number {
  return week.total > 0 ? (week.mix[key] / week.total) * 100 : 0;
}

/** The sources of a week, from the one that produced the most. */
export function bySize(week: Pick<ElectricityWeek, "mix" | "total">): (Source & { energy: number; share: number })[] {
  return SOURCES.map((s) => ({ ...s, energy: week.mix[s.key], share: shareOf(week, s.key) })).sort(
    (a, b) => b.energy - a.energy,
  );
}

/** «4 puntos más que», «1 punto menos que» or «lo mismo que», between two percentages. */
export function pointsText(value: number, reference: number): string {
  // Between the rounded figures that the page shows next to it.
  const points = Math.round(value) - Math.round(reference);
  if (points === 0) return "lo mismo que";
  return `${Math.abs(points)} ${Math.abs(points) === 1 ? "punto" : "puntos"} ${points > 0 ? "más" : "menos"} que`;
}

/** «+4 puntos», «−1 punto» or «igual», for a figure. */
export function formatPoints(value: number, reference: number): string {
  const points = Math.round(value) - Math.round(reference);
  if (points === 0) return "igual";
  return `${points > 0 ? "+" : "−"}${Math.abs(points)} ${Math.abs(points) === 1 ? "punto" : "puntos"}`;
}

/** «46 %», with a space that doesn't break the line. */
export const formatShare = (value: number) => `${Math.round(value)}\u00a0%`;

/** The last week of the file. */
export const lastWeekOf = (data: Electricity) => data.weeks.at(-1)!;

export function electricityTitle(data: Electricity): string {
  const week = lastWeekOf(data);
  const titles = [
    `Electricidad en España: ${Math.round(week.renewable)} % renovable la última semana`,
    `Electricidad en España: ${Math.round(week.renewable)} % renovable`,
  ];
  return titles.find((title) => title.length < MAX_TITLE) ?? titles.at(-1)!;
}

export function electricityDescription(data: Electricity): string {
  const week = lastWeekOf(data);
  const [first, second] = bySize(week);
  const when = weekText(week.start, week.end);
  const texts = [
    `${capitalize(when)}, el ${Math.round(week.renewable)} % de la electricidad de España fue renovable. ` +
      `La que más produjo, ${first.the}, y después ${second.the}. Fuente a fuente, con datos de Red Eléctrica.`,
    `${capitalize(when)}, el ${Math.round(week.renewable)} % de la electricidad de España fue renovable. Fuente a fuente, con datos de Red Eléctrica.`,
  ];
  return texts.find((text) => text.length <= MAX_DESCRIPTION) ?? texts.at(-1)!;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
