// Lógica pura del caudal de los ríos (sin red), para poder probarla.

const DAY = 86_400_000;
/** Con menos años, lo normal de una estación no dice gran cosa. */
const MIN_YEARS = 5;
/** Más que cualquier crecida medida en estas estaciones: lo demás es un error. */
const MAX_FLOW = 15_000;

const round2 = (value) => Math.round(value * 100) / 100;
const round4 = (value) => Math.round(value * 10_000) / 10_000;

/** Misma longitud que el texto: "Andoáin" -> "andoain", para comparar sin tildes. */
const fold = (text) => [...text].map((c) => c.normalize("NFD")[0]).join("").toLowerCase();
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * El lugar de la estación sin repetir el río: "Arga en Funes" -> "Funes",
 * "Torrejón-Tajo" -> "Torrejón", "Emb. de Frieira" -> "Embalse de Frieira".
 */
export function placeName(raw, river) {
  let name = raw.trim().replace(/\s+/g, " ").replace(/^Emb\. /, "Embalse ");
  // "Arba en Tauste" está en el Arba de Luesia: basta con la primera palabra.
  const folded = fold(river.trim());
  const r = `(?:${escape(folded)}|${escape(folded.split(" ")[0])})`;
  const patterns = [new RegExp(`^${r}(?: en |-)`), new RegExp(`(?:-| \\()${r}\\)?$`)];
  for (const pattern of patterns) {
    const match = pattern.exec(fold(name));
    if (match) name = (name.slice(0, match.index) + name.slice(match.index + match[0].length)).trim();
  }
  return name || raw.trim();
}

/** El valor del medio: una crecida de un año no cambia lo que es normal. */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

const valid = (flow) => flow != null && Number.isFinite(flow);

/**
 * @param current  filas de Caudales_Mapa (último boletín): { id, name, river, zone, flow, lon, lat }
 * @param history  filas de Caudales_Total de esas semanas en todos los años: { id, date, flow }
 * @param date     fecha ISO del boletín
 */
export function buildRivers(current, history, date) {
  // Lo de estas semanas no cuenta como referencia: solo los años anteriores.
  const before = Date.parse(`${date}T00:00:00Z`) - 30 * DAY;
  const used = history.filter((r) => valid(r.flow) && Date.parse(`${r.date}T00:00:00Z`) <= before);
  const past = new Map();
  for (const row of used) {
    if (!past.has(row.id)) past.set(row.id, []);
    past.get(row.id).push(row);
  }

  const stations = current
    .map((row) => {
      const rows = past.get(row.id) ?? [];
      const enough = new Set(rows.map((r) => r.date.slice(0, 4))).size >= MIN_YEARS;
      const river = row.river.trim();
      return {
        id: row.id,
        river,
        place: placeName(row.name, river),
        zone: row.zone.trim(),
        lon: round4(row.lon),
        lat: round4(row.lat),
        flow: valid(row.flow) ? round2(row.flow) : null,
        normal: enough ? round2(median(rows.map((r) => r.flow))) : null,
      };
    })
    .sort((a, b) => a.id - b.id);

  const since = used.length ? Math.min(...used.map((r) => Number(r.date.slice(0, 4)))) : null;
  return { date, since, stations };
}

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { stations } = snapshot;
  if (stations.length < 110) return `solo hay ${stations.length} estaciones`;
  const measured = stations.filter((s) => s.flow !== null);
  if (measured.length < 90) return `solo ${measured.length} estaciones dan dato`;
  const invalid = stations.filter(
    (s) =>
      (s.flow !== null && (!Number.isFinite(s.flow) || s.flow < 0 || s.flow > MAX_FLOW)) ||
      !Number.isFinite(s.lon) ||
      !Number.isFinite(s.lat) ||
      s.lon < -10 ||
      s.lon > 4.5 ||
      s.lat < 35.5 ||
      s.lat > 44,
  );
  if (invalid.length > 0) return `valores no válidos: ${invalid.map((s) => `${s.river} en ${s.place}`).join(", ")}`;
  if (new Set(stations.map((s) => s.id)).size !== stations.length) return "hay estaciones repetidas";
  const missing = measured.filter((s) => s.normal === null);
  if (missing.length > measured.length / 10) return `falta lo normal de ${missing.length} estaciones`;
  if (published && snapshot.date < published.date) return "es anterior al ya publicado";
  return null;
}

/** Una estación por línea, para que los cambios semanales se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.stations.map((s) => `    ${JSON.stringify(s)}`).join(",\n");
  return `{\n  "date": ${JSON.stringify(snapshot.date)},\n  "since": ${JSON.stringify(snapshot.since)},\n  "stations": [\n${rows}\n  ]\n}\n`;
}
