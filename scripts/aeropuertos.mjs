// Lógica pura de npm run aeropuertos: los pasajeros de cada aeropuerto español en el
// último mes completo de Eurostat (avia_paoa), frente al mismo mes del año anterior.

export const DATASET = "avia_paoa";

/**
 * «Pasajeros a bordo»: los que llegan y los que salen, contando también los que siguen
 * en el mismo avión (tránsito directo), como hace Aena. «Pasajeros transportados»
 * (PAS_CRD) deja fuera ese tránsito y se aleja algo más de sus cifras.
 */
export const MEASURE = "PAS_BRD";

export const API = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${DATASET}`;
export const SOURCE_URL = `https://ec.europa.eu/eurostat/databrowser/view/${DATASET}/default/table`;
export const LICENSE = "CC BY 4.0";

/** Filtros fijos: una sola medida y todos los vuelos, regulares o no, de pasajeros. */
export const FILTERS = { freq: "M", unit: "PAS", tra_meas: MEASURE, schedule: "TOTAL", tra_cov: "TOTAL" };

/** Meses que se piden: el último completo suele ir unos cinco meses por detrás. */
export const MONTHS_BACK = 26;

/**
 * Aeropuertos españoles que Eurostat puede traer, por su código OACI, con un nombre en
 * castellano sencillo y sus coordenadas, de OurAirports (dominio público,
 * https://ourairports.com/data/), redondeadas a cuatro decimales. Son los de la red de
 * Aena, y Castellón y Murcia-San Javier, que Eurostat también tiene en su lista.
 */
export const AIRPORTS = {
  GCFV: { name: "Fuerteventura", lon: -13.8638, lat: 28.4527 },
  GCGM: { name: "La Gomera", lon: -17.2146, lat: 28.0296 },
  GCHI: { name: "El Hierro", lon: -17.8871, lat: 27.8148 },
  GCLA: { name: "La Palma", lon: -17.7556, lat: 28.6265 },
  GCLP: { name: "Gran Canaria", lon: -15.3866, lat: 27.9319 },
  GCRR: { name: "Lanzarote", lon: -13.6052, lat: 28.9455 },
  GCTS: { name: "Tenerife Sur", lon: -16.5725, lat: 28.0445 },
  GCXO: { name: "Tenerife Norte", lon: -16.3417, lat: 28.4828 },
  // Eurostat llama GECT al helipuerto de Ceuta; el de Aena, en el puerto, es GECE en OurAirports.
  GECT: { name: "Ceuta (helipuerto)", lon: -5.3063, lat: 35.8927 },
  GEML: { name: "Melilla", lon: -2.9563, lat: 35.2798 },
  LEAB: { name: "Albacete", lon: -1.8635, lat: 38.9485 },
  LEAL: { name: "Alicante-Elche", lon: -0.5582, lat: 38.2822 },
  LEAM: { name: "Almería", lon: -2.3701, lat: 36.8439 },
  LEAS: { name: "Asturias", lon: -6.0346, lat: 43.5636 },
  LEBA: { name: "Córdoba", lon: -4.8489, lat: 37.842 },
  LEBB: { name: "Bilbao", lon: -2.9106, lat: 43.3011 },
  LEBG: { name: "Burgos", lon: -3.6208, lat: 42.3576 },
  LEBL: { name: "Barcelona-El Prat", lon: 2.0785, lat: 41.2971 },
  LEBZ: { name: "Badajoz", lon: -6.8213, lat: 38.8913 },
  LECN: { name: "Castellón-El Grao", lon: 0.0264, lat: 39.9984 },
  LECH: { name: "Castellón", lon: 0.0733, lat: 40.2139 },
  LECO: { name: "A Coruña", lon: -8.3773, lat: 43.3021 },
  LECU: { name: "Madrid-Cuatro Vientos", lon: -3.7851, lat: 40.3707 },
  LEGE: { name: "Girona", lon: 2.7618, lat: 41.9046 },
  LEGR: { name: "Granada-Jaén", lon: -3.7774, lat: 37.1887 },
  LEHC: { name: "Huesca", lon: -0.3167, lat: 42.0761 },
  LEIB: { name: "Ibiza", lon: 1.3731, lat: 38.8729 },
  LEJR: { name: "Jerez", lon: -6.0601, lat: 36.7446 },
  LELC: { name: "Murcia-San Javier", lon: -0.8124, lat: 37.775 },
  LELL: { name: "Sabadell", lon: 2.1051, lat: 41.5209 },
  LELN: { name: "León", lon: -5.6534, lat: 42.5907 },
  LELO: { name: "Logroño", lon: -2.3222, lat: 42.461 },
  LEMD: { name: "Madrid-Barajas", lon: -3.5722, lat: 40.4934 },
  LEMG: { name: "Málaga-Costa del Sol", lon: -4.5002, lat: 36.6782 },
  LEMH: { name: "Menorca", lon: 4.2187, lat: 39.8626 },
  LEMI: { name: "Región de Murcia", lon: -1.1249, lat: 37.8029 },
  LEPA: { name: "Palma de Mallorca", lon: 2.7388, lat: 39.5517 },
  LEPP: { name: "Pamplona", lon: -1.6463, lat: 42.77 },
  LERS: { name: "Reus", lon: 1.1684, lat: 41.1475 },
  LESA: { name: "Salamanca", lon: -5.502, lat: 40.9521 },
  LESB: { name: "Palma-Son Bonet", lon: 2.7028, lat: 39.5989 },
  LESO: { name: "San Sebastián", lon: -1.7906, lat: 43.3565 },
  LEST: { name: "Santiago", lon: -8.4151, lat: 42.8963 },
  LEVC: { name: "Valencia", lon: -0.481, lat: 39.4892 },
  LEVD: { name: "Valladolid", lon: -4.8519, lat: 41.7061 },
  LEVT: { name: "Vitoria", lon: -2.7245, lat: 42.8828 },
  LEVX: { name: "Vigo", lon: -8.6268, lat: 42.2318 },
  LEXJ: { name: "Santander", lon: -3.82, lat: 43.4271 },
  LEZG: { name: "Zaragoza", lon: -1.0416, lat: 41.6662 },
  LEZL: { name: "Sevilla", lon: -5.8931, lat: 37.418 },
};

/** Sin ellos no se publica nada. */
export const ESSENTIAL = ["LEMD", "LEBL"];

/** En 2024–2026 Eurostat trae 34 aeropuertos españoles cada mes. */
export const MIN_AIRPORTS = 30;

/** El mes `n` meses antes de `month` (AAAA-MM). */
export function shiftMonth(month, n) {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) - n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** El primer mes que se pide, contando desde hoy (AAAA-MM-DD). */
export const firstMonth = (today) => shiftMonth(today.slice(0, 7), MONTHS_BACK);

/** URL de la API con los filtros fijos y, además, `extra` (p. ej. `{ time: "2026-06" }`). */
export function apiUrl(extra) {
  const url = new URL(API);
  for (const [key, value] of Object.entries({ ...FILTERS, ...extra })) url.searchParams.set(key, value);
  return url.toString();
}

/**
 * Lee una respuesta JSON-stat de Eurostat. Los valores van en un índice plano: el
 * producto de las posiciones en cada dimensión. Devuelve los pasajeros de cada
 * aeropuerto español (sin el prefijo `ES_`) por mes, su nombre en Eurostat y la fecha
 * de actualización.
 */
export function parseResponse(json) {
  const { id, size, dimension, value } = json ?? {};
  if (!Array.isArray(id) || !Array.isArray(size) || !dimension || !value) throw new Error("la respuesta no es JSON-stat");
  for (const [key, expected] of Object.entries(FILTERS)) {
    const codes = Object.keys(dimension[key]?.category?.index ?? {});
    if (codes.length !== 1 || codes[0] !== expected) throw new Error(`la dimensión ${key} no es ${expected}`);
  }
  const strides = size.map((_, i) => size.slice(i + 1).reduce((a, b) => a * b, 1));
  const airportAxis = id.indexOf("rep_airp");
  const timeAxis = id.indexOf("time");
  if (airportAxis < 0 || timeAxis < 0) throw new Error("faltan las dimensiones rep_airp o time");
  const airports = dimension.rep_airp.category;
  const times = dimension.time.category.index;

  const values = new Map();
  const labels = {};
  for (const [code, position] of Object.entries(airports.index)) {
    if (!code.startsWith("ES_") || code === "ES_OTH") continue;
    const short = code.slice(3);
    labels[short] = airports.label?.[code] ?? short;
    const months = new Map();
    for (const [month, t] of Object.entries(times)) {
      const v = value[String(position * strides[airportAxis] + t * strides[timeAxis])];
      if (v === undefined || v === null) continue;
      if (typeof v !== "number") throw new Error(`${short} ${month}: «${v}» no es un número`);
      months.set(month, v);
    }
    values.set(short, months);
  }
  return { values, labels, updated: typeof json.updated === "string" ? json.updated.slice(0, 10) : null };
}

/** Junta las respuestas de varios meses pedidos por separado. */
export function mergeResponses(parts) {
  const values = new Map();
  const labels = {};
  let updated = null;
  for (const part of parts) {
    for (const [code, months] of part.values) {
      if (!values.has(code)) values.set(code, new Map());
      for (const [month, v] of months) values.get(code).set(month, v);
    }
    Object.assign(labels, part.labels);
    if (part.updated && (!updated || part.updated > updated)) updated = part.updated;
  }
  return { values, labels, updated };
}

const withData = (values, month) => [...values].filter(([, months]) => months.has(month)).map(([code]) => code);

/**
 * El último mes con todos los aeropuertos: los que dieron dato el mes anterior y el
 * mismo mes del año anterior deben darlo también. Eurostat recibe España de golpe,
 * pero así un mes a medias no mezcla aeropuertos de dos fechas.
 */
export function pickMonth(values) {
  const months = [...new Set([...values.values()].flatMap((m) => [...m.keys()]))].sort().reverse();
  for (const month of months) {
    const present = new Set(withData(values, month));
    if (present.size === 0) continue;
    const before = withData(values, shiftMonth(month, 1));
    const yearAgo = withData(values, shiftMonth(month, 12));
    if (yearAgo.length === 0) continue;
    const expected = new Set([...before, ...yearAgo]);
    if (present.size >= MIN_AIRPORTS && ESSENTIAL.every((code) => present.has(code)) &&
        [...expected].every((code) => present.has(code))) return month;
  }
  return null;
}

const round = (n, decimals) => Math.round(n * 10 ** decimals) / 10 ** decimals;
const change = (now, before) => (before > 0 ? round((now / before - 1) * 100, 2) : null);

/** «SEVE BALLESTEROS-SANTANDER airport» → «Seve Ballesteros-Santander», para los que no están en la lista. */
export function plainName(label) {
  return label
    .replace(/\s+airport$/i, "")
    .toLowerCase()
    .replace(/(^|[\s/(-])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase());
}

/**
 * Los pasajeros de cada aeropuerto en `month`, del mayor al menor, con los del mismo mes
 * del año anterior. Los que no están en AIRPORTS salen sin coordenadas y en `unknown`.
 */
export function buildSnapshot({ values, labels, updated }, month) {
  const previousMonth = shiftMonth(month, 12);
  const unknown = [];
  const airports = withData(values, month).map((code) => {
    const known = AIRPORTS[code];
    if (!known) unknown.push(code);
    const passengers = values.get(code).get(month);
    const previous = values.get(code).get(previousMonth) ?? null;
    return {
      code,
      name: known?.name ?? plainName(labels[code] ?? code),
      lon: known?.lon ?? null,
      lat: known?.lat ?? null,
      passengers,
      previous,
      change: previous === null ? null : change(passengers, previous),
    };
  });
  airports.sort((a, b) => b.passengers - a.passengers || a.code.localeCompare(b.code));

  // La variación del total, solo con los que se pueden comparar.
  const compared = airports.filter((a) => a.previous !== null);
  const sum = (list, key) => list.reduce((total, a) => total + a[key], 0);
  const total = {
    passengers: sum(airports, "passengers"),
    previous: sum(compared, "previous"),
    change: change(sum(compared, "passengers"), sum(compared, "previous")),
  };
  return {
    snapshot: {
      month,
      previousMonth,
      updated,
      source: { name: "Eurostat", dataset: DATASET, measure: MEASURE, license: LICENSE, url: SOURCE_URL },
      total,
      airports,
    },
    unknown,
  };
}

/** Por qué no se debe publicar, o null si todo cuadra. */
export function findProblem(snapshot, published) {
  const { month, airports, total } = snapshot;
  if (!month) return "no hay ningún mes completo";
  if (!snapshot.updated) return "no se sabe cuándo actualizó Eurostat los datos";
  const missing = ESSENTIAL.filter((code) => !airports.some((a) => a.code === code));
  if (missing.length > 0) return `faltan ${missing.join(" y ")} en ${month}`;
  if (airports.length < MIN_AIRPORTS) return `solo hay ${airports.length} aeropuertos en ${month}`;
  if (published && airports.length < published.airports.length - 2) {
    return `hay ${airports.length} aeropuertos y antes había ${published.airports.length}`;
  }
  if (published && month < published.month) return `${month} es anterior a ${published.month}, ya publicado`;

  for (const a of airports) {
    if (!Number.isInteger(a.passengers) || a.passengers <= 0) return `${a.code} tiene ${a.passengers} pasajeros`;
    // Madrid-Barajas, el mayor, no llega a 7 millones al mes.
    if (a.passengers > 10_000_000) return `${a.code} tiene ${a.passengers} pasajeros`;
    if (a.previous === null) continue;
    if (!Number.isInteger(a.previous) || a.previous < 0) return `${a.code} tenía ${a.previous} pasajeros`;
    // Un aeropuerto pequeño puede doblar o triplicar con una ruta nueva; uno grande, no.
    const ratio = a.passengers / a.previous;
    if (a.previous >= 100_000 && (ratio < 0.5 || ratio > 1.6)) return `${a.code} pasa de ${a.previous} a ${a.passengers}`;
    if (a.previous >= 1000 && (ratio < 0.1 || ratio > 10)) return `${a.code} pasa de ${a.previous} a ${a.passengers}`;
  }
  // España tuvo entre 15 y 34 millones de pasajeros al mes en 2024–2026.
  if (total.passengers < 10_000_000 || total.passengers > 50_000_000) return `el total es de ${total.passengers}`;
  if (total.change === null || Math.abs(total.change) > 30) return `el total cambia un ${total.change} % en un año`;
  return null;
}

/** Un aeropuerto por línea, para que los cambios se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.airports.map((a) => `    ${JSON.stringify(a)}`).join(",\n");
  return [
    "{",
    `  "month": ${JSON.stringify(snapshot.month)},`,
    `  "previousMonth": ${JSON.stringify(snapshot.previousMonth)},`,
    `  "updated": ${JSON.stringify(snapshot.updated)},`,
    `  "source": ${JSON.stringify(snapshot.source)},`,
    `  "total": ${JSON.stringify(snapshot.total)},`,
    `  "airports": [\n${rows}\n  ]`,
    "}",
    "",
  ].join("\n");
}
