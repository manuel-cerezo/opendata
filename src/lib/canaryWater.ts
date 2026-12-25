import type { CanaryWater, IslandSupply } from "./api/aguaCanarias";
import type { IslandZone } from "./islands";

type Values = IslandSupply["desalinated"];

/** 78.3 → "78", 3.17 → "3,2", 0.02 → "0,02": for the sentences. */
export const roundSupply = (value: number) =>
  value >= 10 ? String(Math.round(value)) : value.toLocaleString("es-ES", { maximumSignificantDigits: 2 });

/** 29.77 → "29,8", 0.58 → "0,58": for the table. */
export const formatSupply = (value: number) =>
  value >= 10 ? value.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : roundSupply(value);

/** Position of the last year with a figure, or -1. */
const lastIndex = (values: Values) => values.reduce((last: number, v, i) => (v === null ? last : i), -1);

/** The last figures of the island, each with its own year: they are never mixed. */
export function supplySummary(zone: IslandZone, data: CanaryWater): string {
  const island = data.islands[zone.slug];
  const d = lastIndex(island.desalinated);
  const r = lastIndex(island.reclaimed);
  const last = data.years.length - 1;
  const desalinated = `En el año hidrológico ${data.years[d]}, de octubre a septiembre, en ${zone.name} se suministraron unos ${roundSupply(island.desalinated[d]!)} hm³ de agua desalada`;
  const missing = d < last ? ` De ${data.years[last]} no hay dato.` : "";
  if (r < 0) return `${desalinated}.${missing} De agua regenerada, el informe no da ninguna cifra.`;
  const amount = island.reclaimed[r]!;
  if (r !== d) return `${desalinated}.${missing} De agua regenerada, el último dato es de ${data.years[r]}: ${amount === 0 ? "cero" : `unos ${roundSupply(amount)} hm³`}.`;
  if (amount === 0) return `${desalinated}.${missing} De agua regenerada, el informe pone cero.`;
  return `${desalinated} y unos ${roundSupply(amount)} hm³ de agua regenerada.${missing}`;
}

/** The same figure two years in a row. Nobody supplies exactly the same water twice, so it looks like an estimate. */
const repeats = (values: Values) => values.some((v, i) => i > 0 && !!v && v === values[i - 1]);
const jumps = (values: Values) => values.some((v, i) => i > 0 && v !== null && values[i - 1] !== null && v !== values[i - 1]);

/** What the figures of the island are worth, or null when they change every year. */
export function supplyCaveat(zone: IslandZone, data: CanaryWater): string | null {
  const { desalinated, reclaimed } = data.islands[zone.slug];
  const repeated = [desalinated, reclaimed].filter(repeats);
  if (repeated.length === 0) return null;
  const text = "El informe repite la misma cifra varios años seguidos, señal de que son estimaciones y no medidas de cada año.";
  return repeated.some(jumps) ? `${text} Si de un año a otro hay un salto, puede ser porque cambió la estimación, y no la cantidad de agua.` : text;
}

/** What the notes of the sheet say of a figure, while the table shows its year. */
const NOTES: Record<string, { year: string; text: string }[]> = {
  "la-palma": [
    { year: "2019-20", text: "El dato de 2019-20 es solo el de la desaladora de un hotel." },
    { year: "2021-22", text: "El de 2021-22 incluye el agua que se desaló para regar tras la erupción del volcán Tajogaite." },
  ],
  "la-gomera": [
    {
      year: "2020-21",
      text: "Los ceros están así en el informe. En los de agua desalada puede que faltara el dato, porque esos años ya había capacidad para desalar 0,65 hm³ al año.",
    },
  ],
};

export const supplyNotes = (zone: IslandZone, data: CanaryWater): string[] =>
  (NOTES[zone.slug] ?? []).filter((n) => data.years.includes(n.year)).map((n) => n.text);
