/** Water emergency declared by an island's water council (art. 107 of the Canary Water Law, Ley 12/1990).
 * Editorial reference: every date comes from an official document linked on the page, never from the press.
 */
export interface WaterEmergency {
  /** Date of the resolution that declared it (YYYY-MM-DD). */
  declared: string;
  /** Last day covered by the latest extension (YYYY-MM-DD). */
  until: string;
  /** How the official texts word that end, e.g. "finales de febrero de 2026". */
  untilText: string;
  /** Latest extension agreed by the council's general board. */
  extension: { date: string; months: number; bulletin: string; url: string };
  /** Official notice that ended it before or at the end of the latest extension, if any. */
  closure?: { date: string; by: string; url: string };
  source: string;
}

export const WATER_EMERGENCIES: Partial<Record<string, WaterEmergency>> = {
  // Declared by the CIATF Presidency on 29/05/2024 for six months; extended on 25/11/2024 (three months),
  // 27/02/2025 (eight months, to 28/10/2025) and 16/10/2025 (four months, BOC 223 of 10/11/2025).
  // The Cabildo ended it on 27/02/2026 with no further extension.
  tenerife: {
    declared: "2024-05-29",
    until: "2026-02-28",
    untilText: "finales de febrero de 2026",
    extension: {
      date: "2025-10-16",
      months: 4,
      bulletin: "BOC n.º\u00a0223, de 10 de noviembre de 2025",
      url: "https://sede.gobiernodecanarias.org/boc/boc-a-2025-223-3803.pdf",
    },
    closure: {
      date: "2026-02-27",
      by: "Cabildo de Tenerife",
      url: "https://www.tenerife.es/w/tenerife-finaliza-la-emergencia-h%C3%ADdrica-con-nuevas-infraestructuras-hidr%C3%A1ulicas-estrat%C3%A9gicas-superando-la-sequ%C3%ADa-agr%C3%ADcola",
    },
    source: "Consejo Insular de Aguas de Tenerife",
  },
};

/** Whether the emergency is still in force on `today` (YYYY-MM-DD, compared as text). */
export function isWaterEmergencyActive(emergency: WaterEmergency, today: string): boolean {
  if (emergency.closure && emergency.closure.date <= today) return false;
  return today <= emergency.until;
}

/** Today in the Canary Islands, as YYYY-MM-DD: the build date when prerendering, the visit date in the browser. */
export const todayIso = (now = new Date()) => now.toLocaleDateString("sv-SE", { timeZone: "Atlantic/Canary" });

/** "29 de mayo de 2024" for a YYYY-MM-DD date, without time zone shifts. */
export const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
