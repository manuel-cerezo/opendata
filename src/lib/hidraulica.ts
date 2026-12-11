/** Percentage difference, rounded; null without a reference. */
export function percentChange(value: number, reference: number | null): number | null {
  if (reference === null || reference <= 0) return null;
  return Math.round((value / reference - 1) * 100);
}

/** "un 53 % más que", "un 12 % menos que" or "casi lo mismo que", to continue a sentence. */
export function changeText(change: number): string {
  if (Math.abs(change) < 3) return "casi lo mismo que";
  return `un ${Math.abs(change)} % ${change > 0 ? "más" : "menos"} que`;
}

/** "+53 %", "−12 %" or "igual", for a figure. */
export function formatPercentChange(change: number): string {
  if (Math.abs(change) < 3) return "igual";
  return `${change > 0 ? "+" : "−"}${Math.abs(change)} %`;
}

/** How long the stored energy would last at the pace of a week: "unas 11 semanas", "unos 4 meses"… */
export function lastingText(stored: number, weekly: number): string {
  const weeks = stored / weekly;
  if (weeks < 0.75) return "menos de una semana";
  if (weeks < 1.5) return "una semana";
  if (weeks < 12.5) return `unas ${Math.round(weeks)} semanas`;
  const months = (weeks * 7) / 30.44;
  if (months < 18) return `unos ${Math.round(months)} meses`;
  return `unos ${Math.round(months / 12)} años`;
}

const dayFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });

/** "del 30 de noviembre al 6 de diciembre", "del 1 al 7 de diciembre". */
export function weekText(start: string, end: string): string {
  const [from, to] = [start, end].map((date) => dayFmt.format(new Date(`${date}T00:00:00Z`)));
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `del ${sameMonth ? from.split(" ")[0] : from} al ${to}`;
}

/** "noviembre de 2026". */
export function monthText(month: string): string {
  return monthFmt.format(new Date(`${month}-01T00:00:00Z`));
}
