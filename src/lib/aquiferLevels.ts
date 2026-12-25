import type { CanaryWater, LevelPoint } from "./api/aguaCanarias";

const decimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: true });
const whole = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: true });
const list = new Intl.ListFormat("es-ES");

/** 1816.2 → "1.816,2", 290.9 → "290,9". */
export const formatLevel = (metres: number) => decimal.format(metres);

/** From the first year of the report to the last, to the decimetre; null if either is missing: it never uses another year. */
export function levelChange({ values }: LevelPoint): number | null {
  const first = values[0];
  const last = values.at(-1);
  return first == null || last == null ? null : Math.round((last - first) * 10) / 10;
}

/** -3.7 → "−3,7". */
export const formatChange = (metres: number) => `${metres > 0 ? "+" : metres < 0 ? "−" : ""}${decimal.format(Math.abs(metres))}`;

/** One sentence per direction, with each point by its name: they are never averaged. */
export function levelSummary(points: LevelPoint[], years: string[]): string {
  const changes = points.flatMap((p) => {
    const change = levelChange(p);
    return change === null ? [] : [{ name: p.name, change }];
  });
  const say = (verb: string, some: typeof changes) =>
    some.length > 0 ? `${verb} ${list.format(some.map((c) => `${decimal.format(Math.abs(c.change))} metros en ${c.name}`))}` : null;
  const same = changes.filter((c) => c.change === 0).map((c) => c.name);
  const parts = [
    say("bajó", changes.filter((c) => c.change < 0)),
    say("subió", changes.filter((c) => c.change > 0)),
    same.length > 0 ? `no cambió en ${list.format(same)}` : null,
  ].filter(Boolean);
  const gap = points
    .filter((p) => levelChange(p) === null)
    .map((p) => {
      const ends = [0, years.length - 1].filter((i) => p.values[i] == null).map((i) => years[i]);
      return ` De ${p.name} no hay dato de ${list.format(ends)}, así que no se puede comparar.`;
    })
    .join("");
  return parts.length > 0 ? `Entre ${years[0]} y ${years.at(-1)}, el agua ${parts.join("; ")}.${gap}` : gap.trim();
}

/** The highest ground with a level in the last year: the example of why a higher level is not more water. */
export function depthExample(points: LevelPoint[]): string | null {
  const point = points.filter((p) => p.values.at(-1) != null).sort((a, b) => b.ground - a.ground)[0];
  if (!point) return null;
  const level = point.values.at(-1)!;
  const depth = Math.round((point.ground - level) / 10) * 10;
  return `En ${point.name}, por ejemplo, el terreno está a ${whole.format(point.ground)} metros de altitud y el agua, a unos ${whole.format(level)}: hay que bajar unos ${whole.format(depth)} metros para encontrarla.`;
}

/** What another edition of the report says of a point, while the table shows its year. */
const NOTES: { code: string; year: string; text: string }[] = [
  {
    code: "1240006",
    year: "2020-21",
    text: "Las cifras de La Cañada son menos seguras: para 2021, el informe de ese año daba 295 metros, y este da 299,5 en 2020-21. No sabemos por qué.",
  },
];

export const levelNotes = (points: LevelPoint[], { years }: CanaryWater): string[] =>
  NOTES.filter((n) => years.includes(n.year) && points.some((p) => p.code === n.code)).map((n) => n.text);
