// Lógica pura de los indicadores del INE: de la respuesta de la API al JSON que sirve la web.

/**
 * Código de periodo a partir del año y el FK_Periodo del INE: 2026-11, 2026-Q3 o 2025.
 * No se usa `Fecha` porque es medianoche en España: en UTC cae en el periodo anterior.
 */
export function periodCode(year, period) {
  if (period >= 1 && period <= 12) return `${year}-${String(period).padStart(2, "0")}`;
  if (period >= 19 && period <= 22) return `${year}-Q${period - 18}`;
  if (period === 28) return String(year);
  throw new Error(`periodo del INE desconocido: ${period}`);
}

/** Serie de la API como pares [periodo, valor], del más antiguo al más reciente. */
export function toPoints(raw) {
  return (raw?.Data ?? [])
    .map((d) => [periodCode(d.Anyo, d.FK_Periodo), typeof d.Valor === "number" ? d.Valor : null])
    .sort(([a], [b]) => (a < b ? -1 : 1));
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
