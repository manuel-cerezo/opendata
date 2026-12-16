// Lógica pura de la actualización de embalses (sin red), para poder probarla.
import { toCsv } from "./csv.mjs";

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

const basinName = (raw) => raw.trim().replace(/ - /g, "-");

/** "Consuntivo" (riego y abastecimiento) o "Hidroeléctrico". */
const reservoirUse = (raw) => (raw?.trim().startsWith("Hidro") ? "hydro" : "supply");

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

/** Media de los últimos `years` años, solo si están todos: una media parcial engañaría. */
function fullMean(past, years) {
  const values = past.slice(0, years);
  return values.length === years && values.every((v) => v != null) ? round1(mean(values)) : null;
}

/**
 * @param current  filas de Embalses_Mapa (último boletín)
 * @param history  filas de Embalses_Total en las fechas de comparación: { id, date, water }
 * @param series   semanas del total nacional: { date, water, capacity }
 * @param compare  { date, previous, years: [hace 1 año, hace 2, … hace 10] } (fechas ISO o null)
 */
export { basinName };

/**
 * Una fila por embalse y fecha. El Ministerio a veces carga una semana dos veces (el
 * 8/12/2026 repitió sus 375 embalses) y las sumas por fecha salían dobladas. Se queda
 * la última copia que cargó, la de `order` (su OBJECTID) más alto: es la que corrige
 * a las anteriores.
 * @param rows    { id, date, order, ...valores }
 * @param fields  valores que deberían coincidir entre las copias
 * @returns { rows, dropped: copias descartadas, conflicts: [{ id, date, field, kept, dropped }] }
 */
export function dedupeReservoirRows(rows, fields = []) {
  const groups = new Map();
  for (const row of rows) {
    const key = `${row.id}|${row.date}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const kept = new Set();
  const conflicts = [];
  let dropped = 0;
  for (const copies of groups.values()) {
    const keep = copies.reduce((a, b) => (b.order > a.order ? b : a));
    kept.add(keep);
    for (const copy of copies) {
      if (copy === keep) continue;
      dropped++;
      for (const field of fields) {
        if (!Object.is(copy[field], keep[field])) {
          conflicts.push({ id: keep.id, date: keep.date, field, kept: keep[field], dropped: copy[field] });
        }
      }
    }
  }
  return { rows: rows.filter((r) => kept.has(r)), dropped, conflicts };
}

/**
 * Motivo para no publicar si las copias de una semana dan cifras distintas, o null.
 * Se tolera hasta un 0,1 % de la capacidad de esa semana (unos 56 hm³ en toda España),
 * lo que mueve como mucho una décima el porcentaje de llenado.
 */
export function findDuplicateProblem({ rows, conflicts }) {
  const capacity = new Map();
  for (const r of rows) capacity.set(r.date, (capacity.get(r.date) ?? 0) + (r.capacity ?? 0));
  const doubt = new Map();
  for (const c of conflicts) {
    if (c.field !== "water" && c.field !== "capacity") continue;
    doubt.set(c.date, (doubt.get(c.date) ?? 0) + Math.abs((c.kept ?? 0) - (c.dropped ?? 0)));
  }
  for (const [date, hm3] of doubt) {
    if (!(hm3 <= (capacity.get(date) ?? 0) * 0.001)) {
      return `las copias del ${date} difieren en ${round1(hm3)} hm³`;
    }
  }
  return null;
}

/** Líneas para el log de la acción cuando se descartan copias. */
export function describeDuplicates(service, { rows, dropped, conflicts }) {
  if (dropped === 0) return [];
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  return [
    `::warning title=Embalses duplicados::${service} repite ${dropped} filas (${dates.join(", ")}). ` +
      "Se cuenta un solo dato por embalse y fecha: el último que cargó el Ministerio.",
    ...conflicts.map((c) => `  ${c.date}, embalse ${c.id}: ${c.field} ${c.dropped} → ${c.kept}`),
  ];
}

/** Suma agua y capacidad por grupo como ArcGIS: SUM ignora los nulos y da null si no hay ninguno. */
export function sumReservoirs(rows, keys) {
  const groups = new Map();
  for (const row of rows) {
    const key = JSON.stringify(keys.map((k) => row[k]));
    const sum = groups.get(key) ?? { ...Object.fromEntries(keys.map((k) => [k, row[k]])), water: null, capacity: null };
    for (const field of ["water", "capacity"]) {
      if (row[field] != null) sum[field] = (sum[field] ?? 0) + row[field];
    }
    groups.set(key, sum);
  }
  return [...groups.values()];
}

/**
 * Cambia las sumas del servicio de las fechas con copias por las de sus filas limpias.
 * @param sums   sumas de ArcGIS agrupadas por `keys`, que empiezan por date
 * @param rows   filas limpias de esas fechas, con el mismo filtro que la consulta de las sumas
 * @param dates  fechas que tenían copias
 */
export function replaceSums(sums, rows, dates, keys) {
  const repeated = new Set(dates);
  const compare = (a, b) => {
    for (const k of keys) if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
    return 0;
  };
  return [
    ...sums.filter((s) => !repeated.has(s.date)),
    ...sumReservoirs(rows.filter((r) => repeated.has(r.date)), keys),
  ].sort(compare);
}

/** Conserva la identidad de los embalses omitidos, nunca su lectura anterior. */
export function missingReservoirs(current, published) {
  if (!published) return [];
  const ids = new Set(current.map((r) => r.id));
  const known = [
    ...published.reservoirs.map((r) => ({ ...r, lastReported: published.date })),
    ...(published.missingReservoirs ?? []),
  ];
  return known.filter((r) => !ids.has(r.id)).map(({ id, slug, name, basin, use, capacity, lastReported }) =>
    ({ id, slug, name, basin, use, capacity, lastReported }));
}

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
        basin: basinName(row.ambito_nombre),
        use: reservoirUse(row.Uso),
        lon: round4(row.lon),
        lat: round4(row.lat),
        capacity: row.agua_total,
        water: row.agua_actual,
        // GWh que podrían producir sus centrales con el agua de ahora y con el embalse lleno.
        ...(row.energia_total > 0 && row.energia_actual != null
          ? { energy: row.energia_actual, energyCapacity: row.energia_total }
          : {}),
        weekChange: previous == null ? null : round1(row.agua_actual - previous),
        yearAgo: past[0] ?? null,
        fiveYearMean: fullMean(past, 5),
        tenYearMean: fullMean(past, 10),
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
      fiveYearMean: fullMean(yearTotals, 5),
      tenYearMean: fullMean(yearTotals, 10),
    },
    // Porcentaje de llenado de toda España, semana a semana.
    history: series.map(({ date, water, capacity }) => [date, round1((water * 100) / capacity)]),
    reservoirs,
  };
}

/**
 * Llenado, agua y capacidad de España y de cada cuenca, semana a semana.
 * @param rows   sumas de Embalses_Total por semana y cuenca, solo de los embalses
 *               que dieron dato: { date, basinId, water, capacity }
 * @param names  nombre actual de cada cuenca por su id
 */
export function buildArchive(rows, names) {
  const dates = [...new Set(rows.map((r) => r.date))].sort();
  const index = new Map(dates.map((d, i) => [d, i]));
  const empty = () => dates.map(() => ({ water: 0, capacity: 0 }));
  const spain = empty();
  const basins = new Map([...names.values()].map((name) => [name, empty()]));
  for (const { date, basinId, water, capacity } of rows) {
    if (!Number.isFinite(water) || !Number.isFinite(capacity) || water < 0 || capacity <= 0) {
      throw new Error(`Valores no válidos en el histórico: ${date}, cuenca ${basinId}`);
    }
    const i = index.get(date);
    spain[i].water += water;
    spain[i].capacity += capacity;
    const name = names.get(basinId);
    if (!name) throw new Error(`Cuenca desconocida en el histórico: ${basinId}`);
    basins.get(name)[i].water += water;
    basins.get(name)[i].capacity += capacity;
  }
  const percents = (weeks) =>
    weeks.map(({ water, capacity }) => (capacity > 0 ? round1((water * 100) / capacity) : null));
  // Sin dato es null, también en hm³; cero agua sí es un dato válido.
  const volumes = (key) => {
    const values = (weeks) => weeks.map((w) => w.capacity > 0 ? w[key] : null);
    return { spain: values(spain), basins: Object.fromEntries([...basins].map(([name, weeks]) => [name, values(weeks)])) };
  };
  return {
    date: dates.at(-1),
    dates,
    spain: percents(spain),
    basins: Object.fromEntries([...basins].map(([name, weeks]) => [name, percents(weeks)])),
    water: volumes("water"),
    capacity: volumes("capacity"),
  };
}

/** Una serie por línea. */
export function serializeArchive(archive) {
  const basinLines = (basins, indent = "    ") => Object.entries(basins)
    .map(([name, values]) => `${indent}${JSON.stringify(name)}: ${JSON.stringify(values)}`)
    .join(",\n");
  const volumes = (key) => `  "${key}": {\n    "spain": ${JSON.stringify(archive[key].spain)},\n    "basins": {\n${basinLines(archive[key].basins, "      ")}\n    }\n  }`;
  return `{\n  "date": ${JSON.stringify(archive.date)},\n  "dates": ${JSON.stringify(archive.dates)},\n  "spain": ${JSON.stringify(archive.spain)},\n  "basins": {\n${basinLines(archive.basins)}\n  },\n${volumes("water")},\n${volumes("capacity")}\n}\n`;
}

/** No publicar si los dos servicios del Ministerio aún no concuerdan. */
export function findArchiveProblem(archive, snapshot) {
  if (archive.date !== snapshot.date || archive.dates.length < 2000) return "fecha o semanas incompletas";
  for (const key of ["water", "capacity"]) {
    if (archive[key].spain.at(-1) !== snapshot.totals[key]) return `${key} de España no coincide`;
    const totals = new Map();
    for (const r of snapshot.reservoirs) totals.set(r.basin, (totals.get(r.basin) ?? 0) + r[key]);
    for (const [name, value] of totals) {
      if (archive[key].basins[name]?.at(-1) !== value) return `${key} de ${name} no coincide`;
    }
  }
  const water = archive.water.spain;
  if (snapshot.totals.weekChange != null && round1(water.at(-1) - water.at(-2)) !== snapshot.totals.weekChange) {
    return "el cambio semanal no coincide";
  }
  return null;
}

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { reservoirs, totals } = snapshot;
  if (reservoirs.length < 350) return `solo hay ${reservoirs.length} embalses`;
  const invalid = reservoirs.filter(
    (r) => !Number.isFinite(r.water) || !Number.isFinite(r.capacity) || !Number.isFinite(r.lon) || !Number.isFinite(r.lat) || r.water < 0 || r.capacity <= 0,
  );
  if (invalid.length > 0) return `valores no válidos: ${invalid.map((r) => r.name).join(", ")}`;
  if (reservoirs.every((r) => r.use === "supply")) return "no hay ningún embalse hidroeléctrico";
  if (new Set(reservoirs.map((r) => r.slug)).size !== reservoirs.length) return "hay slugs repetidos";
  if (published && snapshot.date < published.date) return "es anterior al ya publicado";
  // Un servicio recortado no debe parecer una semana normal con unos pocos huecos.
  const missing = snapshot.missingReservoirs ?? [];
  const missingCapacity = missing.reduce((sum, r) => sum + r.capacity, 0);
  if (missingCapacity > (totals.capacity + missingCapacity) * 0.01) {
    return "falta más del 1 % de la capacidad conocida";
  }
  if (missing.some((r) => reservoirs.some((known) => known.id === r.id || known.slug === r.slug))) {
    return "embalses sin dato repetidos o con lectura";
  }
  if (totals.weekChange != null && Math.abs(totals.weekChange) > totals.capacity * 0.15) {
    return `variación semanal inverosímil (${totals.weekChange} hm³)`;
  }
  return null;
}

/** Un embalse por línea, para que los cambios semanales se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.reservoirs.map((r) => `    ${JSON.stringify(r)}`).join(",\n");
  const missing = snapshot.missingReservoirs?.length ? `,\n  "missingReservoirs": ${JSON.stringify(snapshot.missingReservoirs)}` : "";
  return `{\n  "date": ${JSON.stringify(snapshot.date)},\n  "totals": ${JSON.stringify(snapshot.totals)},\n  "history": ${JSON.stringify(snapshot.history)},\n  "reservoirs": [\n${rows}\n  ]${missing}\n}\n`;
}

const percent = (water, capacity) => (capacity > 0 ? round1((water * 100) / capacity) : null);

/** Los embalses del último boletín, en el orden del JSON (de mayor a menor capacidad). */
export function reservoirsCsv(snapshot) {
  return toCsv(
    [
      { header: "Embalse", value: (r) => r.name },
      { header: "Cuenca", value: (r) => r.basin },
      { header: "Uso", value: (r) => (r.use === "hydro" ? "Hidroeléctrico" : "Consumo") },
      { header: "Capacidad (hm³)", value: (r) => r.capacity },
      { header: "Agua embalsada (hm³)", value: (r) => r.water },
      { header: "Llenado (%)", value: (r) => percent(r.water, r.capacity) },
      { header: "Cambio en la semana (hm³)", value: (r) => r.weekChange },
      { header: "Hace un año (hm³)", value: (r) => r.yearAgo },
      { header: "Media de los últimos 5 años (hm³)", value: (r) => r.fiveYearMean },
      { header: "Media de los últimos 10 años (hm³)", value: (r) => r.tenYearMean },
      { header: "Electricidad posible con el agua de ahora (GWh)", value: (r) => r.energy },
      { header: "Electricidad posible con el embalse lleno (GWh)", value: (r) => r.energyCapacity },
      { header: "Fecha del boletín", value: () => snapshot.date },
      { header: "Código del Ministerio", value: (r) => r.id },
      { header: "Longitud", value: (r) => r.lon },
      { header: "Latitud", value: (r) => r.lat },
    ],
    snapshot.reservoirs,
  );
}

/**
 * El histórico en formato ancho: una fila por semana y una columna por serie, como
 * lo espera un gráfico de Excel. En largo serían 17 veces más filas. Las cuencas van
 * por orden alfabético, para que las columnas no cambien de sitio.
 */
export function archiveCsv(archive) {
  const basins = Object.entries(archive.basins).sort(([a], [b]) => a.localeCompare(b, "es"));
  return toCsv(
    [
      { header: "Fecha", value: (i) => archive.dates[i] },
      { header: "España (%)", value: (i) => archive.spain[i] },
      ...basins.map(([name, values]) => ({ header: `${name} (%)`, value: (i) => values[i] })),
      // Se añaden al final: las columnas de porcentajes conservan su posición.
      ...["water", "capacity"].flatMap((key) => {
        const label = key === "water" ? "Agua embalsada" : "Capacidad";
        return [
          { header: `España — ${label} (hm³)`, value: (i) => archive[key].spain[i] },
          ...basins.map(([name]) => ({ header: `${name} — ${label} (hm³)`, value: (i) => archive[key].basins[name][i] })),
        ];
      }),
    ],
    archive.dates.map((_, i) => i),
  );
}
