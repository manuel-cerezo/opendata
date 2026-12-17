// Lógica pura de los indicadores del INE: de la respuesta de la API al JSON que sirve la web.

/** FK_Periodo de la semana 1 a la 53 (las de la EDeS, semanas ISO). */
const WEEK_1 = 29;
const WEEK_53 = 81;
const isWeek = (period) => period >= WEEK_1 && period <= WEEK_53;

/**
 * Código de periodo a partir del año y el FK_Periodo del INE: 2026-11, 2026-Q3, 2026-W44 o 2025.
 * No se usa `Fecha` porque es medianoche en España: en UTC cae en el periodo anterior.
 */
export function periodCode(year, period) {
  if (period >= 1 && period <= 12) return `${year}-${String(period).padStart(2, "0")}`;
  if (period >= 19 && period <= 22) return `${year}-Q${period - 18}`;
  if (isWeek(period)) return `${year}-W${String(period - WEEK_1 + 1).padStart(2, "0")}`;
  if (period === 28) return String(year);
  throw new Error(`periodo del INE desconocido: ${period}`);
}

/** Valor de una observación, o null si no lo tiene. */
function valueOf(d) {
  if (typeof d.Valor !== "number") return null;
  // La EDeS rellena con 0 las semanas que aún no ha estimado: en España nunca hay 0 defunciones.
  if (d.Valor === 0 && isWeek(d.FK_Periodo)) return null;
  return d.Valor;
}

/**
 * Serie de la API como pares [periodo, valor], del más antiguo al más reciente,
 * sin los periodos vacíos del final.
 */
export function toPoints(raw) {
  const points = (raw?.Data ?? [])
    .map((d) => [periodCode(d.Anyo, d.FK_Periodo), valueOf(d)])
    .sort(([a], [b]) => (a < b ? -1 : 1));
  while (points.length && points.at(-1)[1] == null) points.pop();
  return points;
}

/** Última tasa de paro de cada provincia, a partir de la tabla 65349 de la EPA. */
export function unemploymentMap(table, provinces, spainSeries) {
  const latest = new Map(table.map((serie) => [serie.COD, toPoints(serie).at(-1)]));
  const at = (cod) => {
    const point = latest.get(cod);
    if (!point || point[1] == null) throw new Error(`la EPA no trae la serie ${cod}`);
    return point;
  };
  const [period, spain] = at(spainSeries);
  const rates = {};
  for (const { code, unemployment } of provinces) {
    const [itsPeriod, rate] = at(unemployment);
    if (itsPeriod !== period) throw new Error(`la EPA mezcla periodos: ${period} y ${itsPeriod}`);
    rates[code] = rate;
  }
  return { period, spain, rates };
}

/** Motivo para NO publicar los datos, o null si son razonables. */
export function findProblem(series, published) {
  for (const [cod, points] of Object.entries(series)) {
    if (!points.some(([, value]) => value != null)) return `la serie ${cod} viene vacía`;
    const last = published?.[cod]?.at(-1)?.[0];
    if (last && points.at(-1)[0] < last) return `la serie ${cod} es anterior a la ya publicada`;
  }
  return null;
}

/** Una serie por línea, para que los cambios se lean bien en git. */
export function serialize(series) {
  const rows = Object.entries(series).map(([cod, points]) => `  "${cod}": ${JSON.stringify(points)}`);
  return `{\n${rows.join(",\n")}\n}\n`;
}
