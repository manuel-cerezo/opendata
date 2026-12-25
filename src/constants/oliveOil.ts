// El precio del aceite de oliva en origen (OD-64): qué categorías y mercados se leen de la API de la
// Comisión Europea. Lo usan la página /aceite y scripts/actualizar-aceite.mjs, así que no importa nada.

export type OilGrade = "extra" | "virgin" | "lampante";

/** The three that come straight out of the olive, best first. `product` is how the API names them. */
export const OIL_GRADES: { key: OilGrade; name: string; product: string }[] = [
  { key: "extra", name: "Virgen extra", product: "Extra virgin olive oil (up to 0.8%)" },
  { key: "virgin", name: "Virgen", product: "Virgin olive oil (up to 2%)" },
  { key: "lampante", name: "Lampante", product: "Lampante olive oil (2%)" },
];

/** The markets that Spain reports, by the code in their name: «Jaén (ES616)», «Málaga(ES617)». */
export const OIL_MARKETS: { code: string; name: string }[] = [
  { code: "ES431", name: "Badajoz" },
  { code: "ES613", name: "Córdoba" },
  { code: "ES614", name: "Granada" },
  { code: "ES616", name: "Jaén" },
  { code: "ES617", name: "Málaga" },
  { code: "ES618", name: "Sevilla" },
  { code: "ES514", name: "Tarragona" },
  { code: "ES425", name: "Toledo" },
];

/**
 * Monday of the first week shown: the one with the 1st of October 2004, when the first season with
 * the three grades begins (the lampante starts in November 2003).
 */
export const OIL_START = "2004-09-27";

/** «2026-12-14» and 6 → «2026-12-20». */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
