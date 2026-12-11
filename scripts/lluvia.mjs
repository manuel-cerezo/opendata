// Lógica pura de la lluvia de la semana (sin red), para poder probarla.

const DAY = 86_400_000;
/** Con menos años, la media de una estación no dice gran cosa. */
const MIN_YEARS = 5;

const round1 = (value) => Math.round(value * 10) / 10;
const round4 = (value) => Math.round(value * 10_000) / 10_000;

/** "Madrid (A)" -> "Madrid (aeropuerto)", "Bilbao (A) - Bilbo (A)" -> "Bilbao - Bilbo (aeropuerto)". */
export function stationName(raw) {
  let name = raw.trim().replace(/\s+/g, " ");
  const airport = /\(A\)/.test(name);
  name = name.replace(/\s*\(A\)/g, "").replace(/ Obs\.$/, " (observatorio)");
  return airport ? `${name} (aeropuerto)` : name;
}

/** Boletines de esa semana y de las dos vecinas, para que la media no dependa de un solo día. */
export function weekWindow(week) {
  const before = week === 1 ? [52, 53] : [week - 1];
  const after = week === 53 ? [1] : week === 52 ? [53, 1] : [week + 1];
  return [...new Set([...before, week, ...after])].sort((a, b) => a - b);
}

/**
 * @param current  filas de Pluviometros_Mapa (última semana): { id, name, zone, rain, lon, lat }
 * @param history  filas de Pluviometros_Total de esas semanas en todos los años: { id, date, rain }
 * @param date     fecha ISO del boletín
 */
export function buildRain(current, history, date) {
  // Lo de este otoño no cuenta como referencia: solo los años anteriores.
  const before = Date.parse(`${date}T00:00:00Z`) - 30 * DAY;
  const past = new Map();
  for (const row of history) {
    if (row.rain == null || !Number.isFinite(row.rain) || Date.parse(`${row.date}T00:00:00Z`) > before) continue;
    if (!past.has(row.id)) past.set(row.id, []);
    past.get(row.id).push(row);
  }
  const years = (rows) => new Set(rows.map((r) => r.date.slice(0, 4)));

  const stations = current
    .map((row) => {
      const rows = past.get(row.id) ?? [];
      const enough = years(rows).size >= MIN_YEARS;
      return {
        id: row.id,
        name: stationName(row.name),
        zone: row.zone.trim(),
        lon: round4(row.lon),
        lat: round4(row.lat),
        rain: row.rain,
        normal: enough ? round1(rows.reduce((a, r) => a + r.rain, 0) / rows.length) : null,
      };
    })
    .sort((a, b) => a.id - b.id);

  const used = history.filter((r) => Date.parse(`${r.date}T00:00:00Z`) <= before);
  const since = used.length ? Math.min(...used.map((r) => Number(r.date.slice(0, 4)))) : null;
  return { date, since, stations };
}

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { stations } = snapshot;
  if (stations.length < 55) return `solo hay ${stations.length} estaciones`;
  const invalid = stations.filter(
    (s) =>
      !Number.isFinite(s.rain) || !Number.isFinite(s.lon) || !Number.isFinite(s.lat) || s.rain < 0 || s.rain > 600,
  );
  if (invalid.length > 0) return `valores no válidos: ${invalid.map((s) => s.name).join(", ")}`;
  if (new Set(stations.map((s) => s.id)).size !== stations.length) return "hay estaciones repetidas";
  const missing = stations.filter((s) => s.normal == null);
  if (missing.length > stations.length / 10) return `faltan las medias de ${missing.length} estaciones`;
  if (!stations.some((s) => s.lon < -12)) return "no hay ninguna estación en Canarias";
  if (published && snapshot.date < published.date) return "es anterior al ya publicado";
  return null;
}

/** Una estación por línea, para que los cambios semanales se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.stations.map((s) => `    ${JSON.stringify(s)}`).join(",\n");
  return `{\n  "date": ${JSON.stringify(snapshot.date)},\n  "since": ${JSON.stringify(snapshot.since)},\n  "stations": [\n${rows}\n  ]\n}\n`;
}
