import type { IneSeries } from "./api/ine";

/** Titles past this length get cut in the results of Google. */
export const MAX_TITLE = 60;
/** And descriptions past this one. */
export const MAX_DESCRIPTION = 160;

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const QUARTERS = ["primer", "segundo", "tercer", "cuarto"];

/** "2026-11" → "noviembre de 2026"; "2026-Q3" → "el tercer trimestre de 2026". */
export function periodText(period: string): string {
  const quarter = period.match(/^(\d{4})-Q([1-4])$/);
  if (quarter) return `el ${QUARTERS[Number(quarter[2]) - 1]} trimestre de ${quarter[1]}`;
  const month = period.match(/^(\d{4})-(\d{2})$/);
  if (month) return `${MONTHS[Number(month[2]) - 1]} de ${month[1]}`;
  return period;
}

const oneDecimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Last point with a value. */
function latest(points: IneSeries[string] = []) {
  for (let i = points.length - 1; i >= 0; i--) {
    const [period, value] = points[i];
    if (value != null) return { period, value };
  }
  return null;
}

/** The INE series behind the figures of the description. */
export const INFLATION = "IPC290750";
export const UNEMPLOYMENT = "EPA452434";

/** The description of /indicadores, with the last inflation and unemployment. */
export function indicatorsDescription(data: IneSeries | undefined): string {
  const inflation = latest(data?.[INFLATION]);
  const unemployment = latest(data?.[UNEMPLOYMENT]);
  if (!inflation || !unemployment) {
    return "Inflación, PIB, paro, población y vivienda de España: cómo van y cómo han ido, en las series del INE.";
  }
  return (
    `La inflación fue del ${oneDecimal.format(inflation.value)} % en ${periodText(inflation.period)}, y el paro, ` +
    `del ${oneDecimal.format(unemployment.value)} % en ${periodText(unemployment.period)}. ` +
    "Y el PIB, la población y la vivienda, del INE."
  );
}
