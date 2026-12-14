// Lógica pura de los terremotos recientes del IGN: lectura del recurso no documentado,
// normalización, filtros de tiempo (UTC) y geográficos, duplicados y validación del
// fichero que se guarda para el prerender y como respaldo. Sin red, para poder probarla.

export const SOURCE_URL = "https://www.ign.es/web/resources/sismologia/tproximos/terremotos.js";
export const SOURCE_PAGE_URL = "https://www.ign.es/web/ign/portal/ultimos-terremotos";
export const SOURCE_LICENSE_URL = "https://www.ign.es/web/ign/portal/info-aviso-legal";

export const SOURCE = {
  name: "Instituto Geográfico Nacional (IGN)",
  dataset: "Red Sísmica Nacional",
  url: SOURCE_PAGE_URL,
  dataUrl: SOURCE_URL,
  license: "CC BY 4.0",
  licenseNote: "Orden FOM/2807/2015",
  licenseUrl: SOURCE_LICENSE_URL,
};

export const EARTHQUAKE_WINDOWS = [3, 10, 30];
export const STALE_AFTER_MS = 20 * 60 * 1000;

/** Las variables del recurso del IGN, en orden de antigüedad creciente. */
const SOURCE_VARS = { 3: "dias3", 10: "dias10", 30: "dias30" };

/**
 * Cajas geográficas de los terremotos próximos, según el pie de la página oficial del
 * IGN: península, Baleares, Ceuta y Melilla entre 20 ºO y 6 ºE y 32 ºN y 45 ºN;
 * Canarias entre 19 ºO y 13 ºO y 27 ºN y 30 ºN. Incluyen el entorno próximo
 * (Portugal, Francia, norte de África y el Atlántico cercano) que publica el IGN.
 */
export const GEOGRAPHIC_BOXES = [
  { key: "principal", minLon: -20, maxLon: 6, minLat: 32, maxLat: 45 },
  { key: "canarias", minLon: -19, maxLon: -13, minLat: 27, maxLat: 30 },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const FUTURE_TOLERANCE_MS = 60 * 60 * 1000;

const inBox = (box, lon, lat) =>
  lon >= box.minLon && lon <= box.maxLon && lat >= box.minLat && lat <= box.maxLat;

export function isInSpainAndSurroundings(lon, lat) {
  return GEOGRAPHIC_BOXES.some((box) => inBox(box, lon, lat));
}

export function isInCanary(lon, lat) {
  return inBox(GEOGRAPHIC_BOXES[1], lon, lat);
}

/** "2026-12-14 10:14:39" es UTC explícito, como indica el campo `fecha` del IGN (no `fechalocal`). */
export function parseIgnDate(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  if (year < 1900 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const ms = Date.UTC(year, month - 1, day, hour, minute, second);
  const date = new Date(ms);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    date.getUTCHours() !== hour ||
    date.getUTCMinutes() !== minute ||
    date.getUTCSeconds() !== second
  ) {
    return null;
  }
  return ms;
}

/** Cabecera Last-Modified o un ISO ya guardado; null si no es una fecha válida. */
export function parseDateHeader(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function parseOptionalNumber(value, { min = -Infinity, max = Infinity } = {}) {
  if (typeof value === "number") return Number.isFinite(value) && value >= min && value <= max ? value : null;
  if (typeof value !== "string") return null;
  const text = value.trim().replace(",", ".");
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
}

const cleanText = (value) => (typeof value === "string" && value.trim() ? value.trim().replace(/\s+/g, " ") : null);

/**
 * Lee `var dias3 = {...};` sin eval ni Function: busca la variable y extrae el objeto
 * JSON equilibrando llaves y respetando las cadenas.
 */
export function readGeoJsonVariable(text, name) {
  if (typeof text !== "string") return { present: false, value: null };
  const header = new RegExp(`(?:^|[\\s;])var\\s+${name}\\s*=\\s*`);
  const match = header.exec(text);
  if (!match) return { present: false, value: null };
  let start = match.index + match[0].length;
  while (start < text.length && /\s/.test(text[start])) start++;
  if (text[start] !== "{") return { present: true, value: null };
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) {
        try {
          return { present: true, value: JSON.parse(text.slice(start, i + 1)) };
        } catch {
          return { present: true, value: null };
        }
      }
    }
  }
  return { present: true, value: null };
}

function normalizeWindow(days, features, referenceMs) {
  const seen = new Set();
  const earthquakes = [];
  const counts = { source: features.length, invalid: 0, outside: 0, expired: 0, duplicates: 0 };
  const cutoff = referenceMs - days * DAY_MS;

  for (const feature of features) {
    if (!feature || typeof feature !== "object") {
      counts.invalid++;
      continue;
    }
    const geometry = feature.geometry;
    const props = feature.properties;
    if (
      !props ||
      typeof props !== "object" ||
      !geometry ||
      geometry.type !== "Point" ||
      !Array.isArray(geometry.coordinates) ||
      geometry.coordinates.length < 2
    ) {
      counts.invalid++;
      continue;
    }
    const [lon, lat] = geometry.coordinates;
    if (!Number.isFinite(lon) || !Number.isFinite(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90) {
      counts.invalid++;
      continue;
    }
    const timestamp = parseIgnDate(props.fecha);
    if (timestamp === null || timestamp > referenceMs + FUTURE_TOLERANCE_MS) {
      counts.invalid++;
      continue;
    }
    if (!isInSpainAndSurroundings(lon, lat)) {
      counts.outside++;
      continue;
    }
    if (timestamp < cutoff) {
      counts.expired++;
      continue;
    }
    const rawId = cleanText(props.evid);
    const id = rawId ?? `${new Date(timestamp).toISOString()}|${lon.toFixed(4)}|${lat.toFixed(4)}|${Number(props.mag) || 0}`;
    if (seen.has(id)) {
      counts.duplicates++;
      continue;
    }
    seen.add(id);
    const magnitude = parseOptionalNumber(props.mag, { min: -2, max: 10 });
    const depthKm = parseOptionalNumber(props.depth, { min: 0, max: 1000 });
    const intensity = cleanText(props.intensidad);
    earthquakes.push({
      id,
      time: new Date(timestamp).toISOString(),
      timestamp,
      lon,
      lat,
      magnitude,
      magnitudeType: cleanText(props.magtype),
      depthKm,
      intensity,
      place: cleanText(props.loc) ?? "Sin localización",
    });
  }

  earthquakes.sort((a, b) => b.timestamp - a.timestamp || a.id.localeCompare(b.id));
  return { days, earthquakes, counts };
}

/**
 * Convierte el recurso del IGN en las ventanas disponibles (solo las variables que
 * existan y sean GeoJSON válido). La hora de actualización es Last-Modified si es
 * válida; si no, la de descarga, indicado en `updatedFrom`.
 */
export function parseIgnSource(text, { now = Date.now(), lastModified = null } = {}) {
  const nowMs = typeof now === "number" ? now : parseDateHeader(now) ?? Date.now();
  const headerMs = parseDateHeader(lastModified);
  const validHeader = headerMs !== null && headerMs <= nowMs + 5 * 60 * 1000;
  const updatedMs = validHeader ? headerMs : nowMs;
  const windows = {};
  for (const days of EARTHQUAKE_WINDOWS) {
    const { present, value } = readGeoJsonVariable(text, SOURCE_VARS[days]);
    if (!present) continue;
    if (!value || value.type !== "FeatureCollection" || !Array.isArray(value.features)) continue;
    windows[days] = normalizeWindow(days, value.features, updatedMs);
  }
  if (Object.keys(windows).length === 0) {
    throw new Error("El IGN no devuelve ninguna de las ventanas de terremotos esperadas.");
  }
  return {
    source: SOURCE,
    updated: new Date(updatedMs).toISOString(),
    updatedFrom: validHeader ? "ign" : "descarga",
    windows,
  };
}

/** Comprueba que un fichero de datos (el respaldo o el del prerender) tiene la forma esperada. */
export function findSnapshotProblem(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return "no es un objeto";
  if (!snapshot.source || typeof snapshot.source.name !== "string" || typeof snapshot.source.license !== "string") {
    return "le falta la fuente o la licencia";
  }
  if (typeof snapshot.updated !== "string" || parseDateHeader(snapshot.updated) === null) {
    return "la fecha de actualización no es válida";
  }
  if (!snapshot.windows || typeof snapshot.windows !== "object") return "no trae ventanas";
  let windows = 0;
  let events = 0;
  for (const days of EARTHQUAKE_WINDOWS) {
    const window = snapshot.windows[days];
    if (window === undefined) continue;
    if (!window || typeof window !== "object" || window.days !== days || !Array.isArray(window.earthquakes)) {
      return `la ventana de ${days} días no es válida`;
    }
    windows++;
    for (const quake of window.earthquakes) {
      if (
        !quake ||
        typeof quake.id !== "string" ||
        typeof quake.time !== "string" ||
        parseDateHeader(quake.time) === null ||
        !Number.isFinite(quake.lon) ||
        !Number.isFinite(quake.lat) ||
        !(quake.magnitude === null || Number.isFinite(quake.magnitude)) ||
        typeof quake.place !== "string"
      ) {
        return `hay un terremoto no válido en la ventana de ${days} días`;
      }
      events++;
    }
  }
  if (!windows) return "no trae ninguna ventana";
  if (!events) return "no trae ningún terremoto válido";
  return null;
}

/** JSON compacto pero legible, una línea por terremoto. */
export function serializeEarthquakeSnapshot(data) {
  const windows = EARTHQUAKE_WINDOWS.filter((days) => data.windows[days] !== undefined)
    .map((days) => {
      const window = data.windows[days];
      const rows = window.earthquakes.map((quake) => `        ${JSON.stringify(quake)}`).join(",\n");
      return [
        `    "${days}": {`,
        `      "days": ${days},`,
        `      "earthquakes": [`,
        rows,
        "      ],",
        `      "counts": ${JSON.stringify(window.counts)}`,
        "    }",
      ]
        .filter((line, i) => !(i === 3 && rows === ""))
        .join("\n");
    })
    .join(",\n");
  return [
    "{",
    `  "source": ${JSON.stringify(data.source)},`,
    `  "updated": ${JSON.stringify(data.updated)},`,
    `  "updatedFrom": ${JSON.stringify(data.updatedFrom)},`,
    '  "windows": {',
    windows,
    "  }",
    "}",
    "",
  ].join("\n");
}
