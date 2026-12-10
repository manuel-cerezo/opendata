// Lógica pura de la actualización de embalses (sin red), para poder probarla.

/** "Atazar, El" -> "El Atazar" (el boletín pone el artículo al final). */
export function readableName(raw) {
  const name = raw.trim().replace(/\s+/g, " ");
  const match = /^(.+), (\S.*)$/.exec(name);
  return match ? `${match[2]} ${match[1]}` : name;
}

export function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Fecha disponible más próxima al mismo día de hace `years` años. */
export function sameWeekYearsAgo(dates, date, years) {
  const target = new Date(`${date}T00:00:00Z`);
  target.setUTCFullYear(target.getUTCFullYear() - years);
  const distance = (d) => Math.abs(Date.parse(`${d}T00:00:00Z`) - target.getTime());
  const best = dates.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  // Más de una semana de diferencia significa que falta ese boletín.
  return distance(best) <= 7 * 86_400_000 ? best : null;
}

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const round4 = (value) => Math.round(value * 10_000) / 10_000;
const round1 = (value) => Math.round(value * 10) / 10;

/**
 * @param current  filas de Embalses_Mapa (último boletín)
 * @param history  filas de Embalses_Total en las fechas de comparación: { id, date, water }
 * @param series   semanas del total nacional: { date, water, capacity }
 * @param compare  { date, previous, years: [hace 1 año, hace 2, … hace 10] } (fechas ISO o null)
 */
export function buildSnapshot(current, history, compare, series = []) {
  const waterAt = new Map(
    history.filter((r) => r.water != null).map((r) => [`${r.id}|${r.date}`, r.water]),
  );
  const at = (id, date) => (date ? (waterAt.get(`${id}|${date}`) ?? null) : null);

  const slugs = new Map();
  for (const row of current) {
    const slug = slugify(readableName(row.embalse_nombre));
    slugs.set(slug, (slugs.get(slug) ?? 0) + 1);
  }

  const reservoirs = current
    .map((row) => {
      const id = row.EMBALSE_ID;
      const name = readableName(row.embalse_nombre);
      const slug = slugify(name);
      const previous = at(id, compare.previous);
      const past = compare.years.map((date) => at(id, date));
      return {
        id,
        slug: slugs.get(slug) > 1 ? `${slug}-${id}` : slug,
        name,
        basin: row.ambito_nombre.trim().replace(/ - /g, "-"),
        lon: round4(row.lon),
        lat: round4(row.lat),
        capacity: row.agua_total,
        water: row.agua_actual,
        weekChange: previous == null ? null : round1(row.agua_actual - previous),
        yearAgo: past[0] ?? null,
        // Solo con los diez años completos: una media parcial engañaría.
        tenYearMean:
          past.length === 10 && past.every((v) => v != null) ? round1(mean(past)) : null,
      };
    })
    .sort((a, b) => b.capacity - a.capacity || a.id - b.id);

  const totalAt = (date) => {
    const rows = history.filter((r) => r.date === date && r.water != null);
    // Sin filas falta el dato: no es que hubiera cero agua.
    return rows.length > 0 ? rows.reduce((a, r) => a + r.water, 0) : null;
  };
  const water = reservoirs.reduce((a, r) => a + r.water, 0);
  const previousTotal = totalAt(compare.previous);
  const yearTotals = compare.years.map(totalAt);

  return {
    date: compare.date,
    totals: {
      capacity: reservoirs.reduce((a, r) => a + r.capacity, 0),
      water,
      weekChange: previousTotal == null ? null : round1(water - previousTotal),
      yearAgo: yearTotals[0] ?? null,
      tenYearMean:
        yearTotals.length === 10 && yearTotals.every((v) => v != null)
          ? round1(mean(yearTotals))
          : null,
    },
    // Porcentaje de llenado de toda España, semana a semana.
    history: series.map(({ date, water, capacity }) => [date, round1((water * 100) / capacity)]),
    reservoirs,
  };
}

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { reservoirs, totals } = snapshot;
  if (reservoirs.length < 350) return `solo hay ${reservoirs.length} embalses`;
  const invalid = reservoirs.filter(
    (r) => !Number.isFinite(r.water) || !Number.isFinite(r.capacity) || !Number.isFinite(r.lon) || !Number.isFinite(r.lat) || r.water < 0 || r.capacity <= 0,
  );
  if (invalid.length > 0) return `valores no válidos: ${invalid.map((r) => r.name).join(", ")}`;
  if (new Set(reservoirs.map((r) => r.slug)).size !== reservoirs.length) return "hay slugs repetidos";
  if (published && snapshot.date < published.date) return "es anterior al ya publicado";
  if (totals.weekChange != null && Math.abs(totals.weekChange) > totals.capacity * 0.15) {
    return `variación semanal inverosímil (${totals.weekChange} hm³)`;
  }
  return null;
}

/** Un embalse por línea, para que los cambios semanales se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.reservoirs.map((r) => `    ${JSON.stringify(r)}`).join(",\n");
  return `{\n  "date": ${JSON.stringify(snapshot.date)},\n  "totals": ${JSON.stringify(snapshot.totals)},\n  "history": ${JSON.stringify(snapshot.history)},\n  "reservoirs": [\n${rows}\n  ]\n}\n`;
}
