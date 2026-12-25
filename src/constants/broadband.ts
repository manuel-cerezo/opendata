// Las líneas de banda ancha fija de la CNMC (OD-66): qué tecnologías se distinguen y cómo las llaman sus
// dos ficheros. Lo usan la página /banda-ancha y scripts/actualizar-banda-ancha.mjs, así que no importa nada.

export type Technology = "fibre" | "adsl" | "cable" | "other";

/** `monthly` and `yearly` are the names in the file of Spain and in the one of the provinces. */
export const TECHNOLOGIES: { key: Technology; name: string; monthly: string[]; yearly: string[] }[] = [
  { key: "fibre", name: "Fibra", monthly: ["FTTH"], yearly: ["Líneas banda ancha FTTH"] },
  { key: "adsl", name: "ADSL", monthly: ["xDSL"], yearly: ["Líneas banda ancha xDSL"] },
  { key: "cable", name: "Cable", monthly: ["HFC"], yearly: ["Líneas banda ancha HFC"] },
  {
    key: "other",
    name: "Otras",
    monthly: ["Otros accesos banda ancha fija", "WIFI-WIMAX-LMDS"],
    yearly: ["Líneas banda ancha otras tecnologías"],
  },
];

/** The first month of the source. */
export const BROADBAND_START = "2007-01";

/** «2026-10» and 1 → «2026-11». */
export function addMonths(month: string, count: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + count;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}
