// Lógica pura para las filas que el Ministerio carga dos veces en sus servicios de
// ArcGIS (sin red), para poder probarla. Ver OD-74 (embalses) y OD-75 (lluvia y ríos).

/**
 * Una fila por `id` y `date`. El Ministerio a veces carga una semana dos veces (el
 * 8/12/2026 repitió sus 375 embalses) y las sumas por fecha salían dobladas. Se queda
 * la última copia que cargó, la de `order` (su OBJECTID) más alto: es la que corrige
 * a las anteriores.
 * @param rows    { id, date, order, ...valores }
 * @param fields  valores que deberían coincidir entre las copias
 * @returns { rows, dropped: copias descartadas, dates: fechas con copias,
 *            conflicts: [{ id, date, field, kept, dropped }] }
 */
export function dedupeRows(rows, fields = []) {
  const groups = new Map();
  for (const row of rows) {
    const key = `${row.id}|${row.date}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const kept = new Set();
  const dates = new Set();
  const conflicts = [];
  let dropped = 0;
  for (const copies of groups.values()) {
    const keep = copies.reduce((a, b) => (b.order > a.order ? b : a));
    kept.add(keep);
    for (const copy of copies) {
      if (copy === keep) continue;
      dropped++;
      dates.add(keep.date);
      for (const field of fields) {
        if (!Object.is(copy[field], keep[field])) {
          conflicts.push({ id: keep.id, date: keep.date, field, kept: keep[field], dropped: copy[field] });
        }
      }
    }
  }
  return { rows: rows.filter((r) => kept.has(r)), dropped, dates: [...dates].sort(), conflicts };
}

/**
 * Motivo para no publicar si las copias de una fecha dan datos distintos en más del
 * `share` de sus estaciones, o null. Que el Ministerio corrija unas pocas estaciones es
 * normal; que cambie muchas es que no sabemos cuál de las dos cargas es la buena.
 */
export function findStationConflictProblem({ rows, conflicts }, share = 0.05) {
  const stations = new Map();
  for (const r of rows) stations.set(r.date, (stations.get(r.date) ?? 0) + 1);
  const changed = new Map();
  for (const c of conflicts) {
    if (!changed.has(c.date)) changed.set(c.date, new Set());
    changed.get(c.date).add(c.id);
  }
  for (const [date, ids] of changed) {
    const total = stations.get(date) ?? 0;
    if (!(ids.size <= total * share)) {
      return `las copias del ${date} dan datos distintos en ${ids.size} de ${total} estaciones`;
    }
  }
  return null;
}

/** Líneas para el log de la acción cuando se descartan copias de estaciones. */
export function describeStationDuplicates(service, { dropped, dates, conflicts }) {
  if (dropped === 0) return [];
  return [
    `::warning title=Estaciones duplicadas::${service} repite ${dropped} filas (${dates.join(", ")}). ` +
      "Se cuenta un solo dato por estación y fecha: el último que cargó el Ministerio.",
    ...conflicts.map((c) => `  ${c.date}, estación ${c.id}: ${c.field} ${c.dropped} → ${c.kept}`),
  ];
}

/**
 * Quita las copias de `rows` ({ id, date, order, ...valores }), avisa en el log y
 * lanza un error si cambian demasiadas estaciones: así no se publica. Da las filas limpias.
 */
export function cleanStations(service, rows, fields, log = console.log) {
  const result = dedupeRows(rows, fields);
  for (const line of describeStationDuplicates(service, result)) log(line);
  const problem = findStationConflictProblem(result);
  if (problem) throw new Error(`${service} tiene estaciones repetidas con datos distintos: ${problem}.`);
  return result.rows;
}
