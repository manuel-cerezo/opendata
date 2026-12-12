// Lógica pura del caudal de los ríos (sin red), para poder probarla.

const DAY = 86_400_000;
/** Con menos años, lo normal de una estación no dice gran cosa. */
const MIN_YEARS = 5;
/** Más que cualquier crecida medida en estas estaciones: lo demás es un error. */
const MAX_FLOW = 15_000;
/** Con una presa a menos de esto, la estación está en la presa, se llame como se llame el río en el inventario. */
const AT_DAM_KM = 1;
/** En el mismo río, hasta aquí: entre la presa y la estación apenas entra agua. */
const NEAR_DAM_KM = 5;
/** Hectómetros cúbicos: por debajo es un azud o una balsa, que no guarda agua para soltarla después. */
const MIN_DAM_CAPACITY = 5;
/** Menos sería que el inventario de presas ha llegado vacío o a medias. */
const MIN_REGULATED = 20;

/**
 * Correcciones a mano de las estaciones bajo una presa, por código: el nombre
 * con el que se conoce la presa, o null si la estación no mide lo que suelta.
 */
export const DAM_CORRECTIONS = {
  // Ponferrada, a 4 km de la presa: el inventario la escribe sin tilde.
  120: "Bárcena",
};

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

/** Kilómetros entre dos puntos { lon, lat }: de sobra para distancias de unos pocos km. */
export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const x = (b.lon - a.lon) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return 6371 * Math.hypot(x, y);
}

const LOWER = new Set(["de", "del", "la", "las", "los", "el", "y", "e", "da", "do", "das", "dos"]);

/** El nombre del inventario, legible: "PEARES, LOS" -> "Los Peares", "SAN JUAN" -> "San Juan". */
export function damName(raw) {
  const [main, article] = raw.trim().split(/\s*,\s*/);
  const words = `${article ? `${article} ` : ""}${main}`.toLowerCase().split(/\s+/);
  return words.map((w, i) => (i > 0 && LOWER.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}

/** Si el río de la presa ("RÍO TAJO", "RIU TER") es el de la estación ("Tajo"). */
function sameRiver(damRiver, river) {
  const first = fold(river.trim()).split(" ")[0];
  return first.length > 0 && new RegExp(`(^|[^a-z])${escape(first)}([^a-z]|$)`).test(fold(damRiver ?? ""));
}

/**
 * La presa que tiene la estación justo encima, o null. Una estación está bajo
 * una presa si hay una de al menos MIN_DAM_CAPACITY a menos de AT_DAM_KM, o en
 * el mismo río a menos de NEAR_DAM_KM; las que miden lo que entra en un
 * embalse ("Cíjara (Entrada)") están aguas arriba y no cuentan.
 *
 * @param station { name, river, lon, lat }
 * @param dams    presas del inventario: { name, river, capacity (hm³ o null), lon, lat }
 * @returns       { name, km } de la más cercana
 */
export function findDam(station, dams) {
  if (fold(station.name).includes("entrada")) return null;
  let best = null;
  for (const dam of dams) {
    if (!(dam.capacity >= MIN_DAM_CAPACITY)) continue;
    const km = distanceKm(station, dam);
    const near = km <= AT_DAM_KM || (km <= NEAR_DAM_KM && sameRiver(dam.river, station.river));
    if (near && (!best || km < best.km)) best = { name: dam.name, km };
  }
  return best;
}

/**
 * Cómo se llama la presa en la web. Si la estación está en la presa, su
 * propio nombre ("Emb. de Los Peares", "Ricobayo (salida embalse)") es el
 * de la presa y lleva tildes; si no, el del inventario.
 */
function damLabel(id, place, dam) {
  if (Object.hasOwn(DAM_CORRECTIONS, id)) return DAM_CORRECTIONS[id];
  if (!dam) return null;
  const own = place.replace(/^Embalse de /, "").replace(/\s*\(salida embalse\)$/i, "");
  const inventory = damName(dam.name);
  return dam.km <= AT_DAM_KM || fold(own) === fold(inventory) ? own : inventory;
}

const valid = (flow) => flow != null && Number.isFinite(flow);

/**
 * @param current  filas de Caudales_Mapa (último boletín): { id, name, river, zone, flow, lon, lat }
 * @param history  filas de Caudales_Total de esas semanas en todos los años: { id, date, flow }
 * @param date     fecha ISO del boletín
 * @param dams     presas del inventario: { name, river, capacity, lon, lat }
 */
export function buildRivers(current, history, date, dams = []) {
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
      const place = placeName(row.name, river);
      return {
        id: row.id,
        river,
        place,
        zone: row.zone.trim(),
        lon: round4(row.lon),
        lat: round4(row.lat),
        flow: valid(row.flow) ? round2(row.flow) : null,
        normal: enough ? round2(median(rows.map((r) => r.flow))) : null,
        // Bajo una presa, la estación mide lo que suelta el embalse, no lo que trae el río.
        dam: damLabel(row.id, place, findDam({ ...row, river }, dams)),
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
  const regulated = stations.filter((s) => s.dam).length;
  if (regulated < MIN_REGULATED) return `solo ${regulated} estaciones están bajo una presa: falta el inventario de presas`;
  if (published && snapshot.date < published.date) return "es anterior al ya publicado";
  return null;
}

/** Una estación por línea, para que los cambios semanales se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.stations.map((s) => `    ${JSON.stringify(s)}`).join(",\n");
  return `{\n  "date": ${JSON.stringify(snapshot.date)},\n  "since": ${JSON.stringify(snapshot.since)},\n  "stations": [\n${rows}\n  ]\n}\n`;
}
