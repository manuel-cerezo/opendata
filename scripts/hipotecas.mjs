// Lógica pura del Euríbor y el tipo de las hipotecas (OD-51): de la API del Banco
// de España al JSON que sirve la web, con el mismo formato que indicadores.json.

/** Desde cuándo se publican: el primer Euríbor es de enero de 1999. */
export const SINCE = "1999-01";

/** Un tipo de interés fuera de esto es un error de la fuente, no un dato. */
const MIN_RATE = -5;
const MAX_RATE = 25;

/**
 * Serie de la API (`listaSeries`) como pares [periodo, valor], del más antiguo al
 * más reciente y desde 1999. Las fechas son el día 1 del mes a las 9:15 o 8:15 UTC
 * (medianoche y cuarto en España): el mes es el de la fecha en UTC.
 */
export function toPoints(raw, since = SINCE) {
  if (raw?.codFrecuencia !== "M") throw new Error(`la serie ${raw?.serie} no es mensual`);
  const { fechas = [], valores = [] } = raw;
  if (fechas.length !== valores.length) throw new Error(`la serie ${raw.serie} trae fechas y valores descuadrados`);
  return fechas
    .map((fecha, i) => [fecha.slice(0, 7), typeof valores[i] === "number" ? valores[i] : null])
    .filter(([period]) => /^\d{4}-\d{2}$/.test(period) && period >= since)
    .sort(([a], [b]) => (a < b ? -1 : 1));
}

/** Motivo para NO publicar los datos, o null si son razonables. */
export function findProblem(series, published) {
  for (const [code, points] of Object.entries(series)) {
    if (!points.some(([, value]) => value != null)) return `la serie ${code} viene vacía`;
    if (points[0][0] !== SINCE) return `la serie ${code} no empieza en ${SINCE}`;
    const odd = points.find(([, value]) => value != null && (value < MIN_RATE || value > MAX_RATE));
    if (odd) return `la serie ${code} trae un ${odd[1]} % en ${odd[0]}`;
    if (new Set(points.map(([period]) => period)).size !== points.length) return `la serie ${code} repite meses`;
    const last = published?.[code]?.at(-1)?.[0];
    if (last && points.at(-1)[0] < last) return `la serie ${code} es anterior a la ya publicada`;
  }
  return null;
}
