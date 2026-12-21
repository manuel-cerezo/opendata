// Lógica pura de npm run carburantes: el precio medio de la gasolina 95 y del gasóleo A
// en cada provincia, con los datos de todas las gasolineras que da el Ministerio para la
// Transición Ecológica (MITECO), y su histórico diario.

/**
 * Servicio REST de precios de carburantes. Se mudó de sedeaplicaciones.minetur.gob.es
 * (que en diciembre de 2026 respondía 503) a este dominio, el que da el propio
 * Geoportal en /geoportal/rest/properties/urlSedeAplicaciones.
 */
export const API = "https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes";

/** Lo que se cita: el Geoportal de Gasolineras, con licencia CC BY 4.0 según sus metadatos en la IDEE. */
export const SOURCE = {
  name: "Geoportal de Gasolineras",
  author: "Ministerio para la Transición Ecológica y el Reto Demográfico",
  url: "https://geoportalgasolineras.es/",
  license: "CC BY 4.0",
};

/** Los dos carburantes que se siguen, con la columna de su precio en la respuesta. */
export const FUELS = {
  g95: "Precio Gasolina 95 E5",
  goa: "Precio Gasoleo A",
};

/** Las 52 provincias, por su código del INE, el mismo que da el Ministerio. */
export const PROVINCE_CODES = Array.from({ length: 52 }, (_, i) => String(i + 1).padStart(2, "0"));

/** Precios fuera de este intervalo, en euros por litro, se toman por errores de la gasolinera. */
const MIN_PRICE = 0.5;
const MAX_PRICE = 4;

/** Gasolineras más baratas que se guardan por provincia y carburante. */
export const CHEAPEST = 5;

/** Todas las gasolineras de hoy, con los precios en vigor. */
export const todayUrl = () => `${API}/EstacionesTerrestres/`;

/** Las de un día pasado: «2026-12-15» → …/EstacionesTerrestresHist/15-12-2026. */
export function historyUrl(date) {
  const [y, m, d] = date.split("-");
  return `${API}/EstacionesTerrestresHist/${d}-${m}-${y}`;
}

/** «1,599» → 1.599; vacío o fuera de lo razonable → null. */
export function parsePrice(text) {
  if (typeof text !== "string" || !text.trim()) return null;
  const value = Number(text.trim().replace(",", "."));
  return Number.isFinite(value) && value >= MIN_PRICE && value <= MAX_PRICE ? value : null;
}

/** «17/12/2026 1:03:05» → { date: "2026-12-17", time: "01:03" }, en hora peninsular. */
export function parseSourceDate(text) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(text ?? "");
  if (!match) return null;
  const [, d, m, y, h, min] = match;
  return { date: `${y}-${m}-${d}`, time: h === undefined ? null : `${h.padStart(2, "0")}:${min}` };
}

const round3 = (value) => Math.round(value * 1000) / 1000;

const mean = (values) => (values.length ? round3(values.reduce((a, b) => a + b, 0) / values.length) : null);

/** «AVENIDA  CASTILLA LA MANCHA, 26 » → «AVENIDA CASTILLA LA MANCHA, 26». */
const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim();

/**
 * Las medias del día. Cada gasolinera abierta al público cuenta una vez, venda lo que venda
 * y sea grande o pequeña: es la media de los precios que se ven en los postes, no la de lo
 * que se vende. España incluye las islas, Ceuta y Melilla, con sus impuestos propios.
 */
export function summarize(response) {
  const when = parseSourceDate(response?.Fecha);
  const stations = response?.ListaEESSPrecio;
  if (!when || !Array.isArray(stations)) throw new Error("La respuesta del Ministerio no trae fecha o gasolineras");
  const all = { g95: [], goa: [] };
  const byProvince = new Map();
  for (const s of stations) {
    // Venta restringida: cooperativas y flotas, no para cualquiera.
    if (s["Tipo Venta"] === "R") continue;
    const code = s.IDProvincia;
    if (!PROVINCE_CODES.includes(code)) continue;
    const province = byProvince.get(code) ?? { g95: [], goa: [] };
    byProvince.set(code, province);
    for (const [fuel, column] of Object.entries(FUELS)) {
      const price = parsePrice(s[column]);
      if (price === null) continue;
      all[fuel].push(price);
      province[fuel].push({
        price,
        name: clean(s["Rótulo"]),
        address: clean(s["Dirección"]),
        town: clean(s.Municipio),
      });
    }
  }
  const provinces = {};
  const cheapest = {};
  for (const code of PROVINCE_CODES) {
    const province = byProvince.get(code);
    if (!province) continue;
    provinces[code] = {};
    cheapest[code] = {};
    for (const fuel of Object.keys(FUELS)) {
      const list = province[fuel];
      provinces[code][fuel] = mean(list.map((s) => s.price));
      provinces[code][`${fuel}Stations`] = list.length;
      cheapest[code][fuel] = [...list]
        .sort((a, b) => a.price - b.price || a.town.localeCompare(b.town, "es") || a.address.localeCompare(b.address, "es"))
        .slice(0, CHEAPEST);
    }
  }
  return {
    date: when.date,
    time: when.time,
    spain: {
      g95: mean(all.g95),
      goa: mean(all.goa),
      g95Stations: all.g95.length,
      goaStations: all.goa.length,
    },
    provinces,
    cheapest,
  };
}

/** Menos gasolineras con precio que estas, en toda España, es un listado a medias (hay unas 11.000). */
const MIN_STATIONS = 9000;
/** Un salto mayor de un día para otro en la media de España, en tanto por uno, es un error. */
const MAX_DAY_CHANGE = 0.15;

/** Por qué no se debe publicar un día, o null si es verosímil. */
export function findProblem(day, previous) {
  for (const fuel of Object.keys(FUELS)) {
    const count = day.spain[`${fuel}Stations`];
    if (count < MIN_STATIONS) return `solo ${count} gasolineras con precio de ${fuel}`;
    const price = day.spain[fuel];
    if (price === null || price < 0.8 || price > 3) return `media de ${fuel} inverosímil: ${price}`;
    const missing = PROVINCE_CODES.filter((code) => day.provinces[code]?.[fuel] == null);
    if (missing.length) return `faltan provincias en ${fuel}: ${missing.join(", ")}`;
    const before = previous?.spain?.[fuel];
    if (before && previous.date < day.date && Math.abs(price / before - 1) > MAX_DAY_CHANGE) {
      return `la media de ${fuel} pasa de ${before} a ${price} en un día`;
    }
  }
  return null;
}

/** «2026-12-15» + 1 → «2026-12-16». */
export function shiftDate(date, days) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** La fecha de hoy en España peninsular («2026-12-21»), la de los precios del Ministerio. */
export function madridDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);
}

/** Días entre `from` y `to`, ambos incluidos, que faltan en el histórico; los más recientes primero, como mucho `max`. */
export function missingDates(history, from, to, max = Infinity) {
  const have = new Set(history?.dates ?? []);
  const missing = [];
  for (let date = to; date >= from && missing.length < max; date = shiftDate(date, -1)) {
    if (!have.has(date)) missing.push(date);
  }
  return missing;
}

/** Un histórico vacío: fechas y, por cada serie, un precio por fecha (o null). */
export function emptyHistory() {
  return { dates: [], spain: { g95: [], goa: [] }, provinces: Object.fromEntries(PROVINCE_CODES.map((c) => [c, { g95: [], goa: [] }])) };
}

/** El histórico con las medias de esos días, en orden de fecha; un día que ya estaba se sustituye. */
export function mergeHistory(history, days) {
  const rows = new Map();
  const base = history ?? emptyHistory();
  base.dates.forEach((date, i) => {
    rows.set(date, {
      spain: { g95: base.spain.g95[i], goa: base.spain.goa[i] },
      provinces: Object.fromEntries(
        PROVINCE_CODES.map((c) => [c, { g95: base.provinces[c]?.g95[i] ?? null, goa: base.provinces[c]?.goa[i] ?? null }]),
      ),
    });
  });
  for (const day of days) {
    rows.set(day.date, {
      spain: { g95: day.spain.g95, goa: day.spain.goa },
      provinces: Object.fromEntries(
        PROVINCE_CODES.map((c) => [c, { g95: day.provinces[c]?.g95 ?? null, goa: day.provinces[c]?.goa ?? null }]),
      ),
    });
  }
  const dates = [...rows.keys()].sort();
  const out = emptyHistory();
  out.dates = dates;
  for (const date of dates) {
    const row = rows.get(date);
    for (const fuel of Object.keys(FUELS)) {
      out.spain[fuel].push(row.spain[fuel] ?? null);
      for (const c of PROVINCE_CODES) out.provinces[c][fuel].push(row.provinces[c][fuel] ?? null);
    }
  }
  return out;
}

/**
 * El fichero del día: medias, gasolineras contadas y fuente, con la media de hace una semana
 * (`g95Week`, `goaWeek`) si está en el histórico. Las más baratas van aparte.
 */
export function snapshotOf(day, history = null) {
  const i = history ? history.dates.indexOf(shiftDate(day.date, -7)) : -1;
  const withWeek = (averages, series) => ({
    ...averages,
    g95Week: i < 0 ? null : (series?.g95[i] ?? null),
    goaWeek: i < 0 ? null : (series?.goa[i] ?? null),
  });
  return {
    date: day.date,
    time: day.time,
    source: SOURCE,
    spain: withWeek(day.spain, history?.spain),
    provinces: Object.fromEntries(
      Object.entries(day.provinces).map(([code, averages]) => [code, withWeek(averages, history?.provinces[code])]),
    ),
  };
}

/** Una línea por provincia, para que los cambios se lean en un diff. */
export function serializeSnapshot(snapshot) {
  const rows = PROVINCE_CODES.filter((c) => snapshot.provinces[c]).map(
    (c) => `    ${JSON.stringify(c)}: ${JSON.stringify(snapshot.provinces[c])}`,
  );
  return [
    "{",
    `  "date": ${JSON.stringify(snapshot.date)},`,
    `  "time": ${JSON.stringify(snapshot.time)},`,
    `  "source": ${JSON.stringify(snapshot.source)},`,
    `  "spain": ${JSON.stringify(snapshot.spain)},`,
    `  "provinces": {\n${rows.join(",\n")}\n  }`,
    "}",
    "",
  ].join("\n");
}

/** Las gasolineras más baratas de cada provincia, con la fecha y la hora de sus precios. */
export function serializeCheapest(day) {
  const rows = PROVINCE_CODES.filter((c) => day.cheapest[c]).map((c) => `    ${JSON.stringify(c)}: ${JSON.stringify(day.cheapest[c])}`);
  return [
    "{",
    `  "date": ${JSON.stringify(day.date)},`,
    `  "time": ${JSON.stringify(day.time)},`,
    `  "provinces": {\n${rows.join(",\n")}\n  }`,
    "}",
    "",
  ].join("\n");
}

/** Una línea por serie. */
export function serializeHistory(history) {
  const series = (indent, fuels) =>
    Object.keys(FUELS)
      .map((fuel) => `${indent}${JSON.stringify(fuel)}: ${JSON.stringify(fuels[fuel])}`)
      .join(",\n");
  const provinces = PROVINCE_CODES.map((c) => `    ${JSON.stringify(c)}: {\n${series("      ", history.provinces[c])}\n    }`);
  return [
    "{",
    `  "source": ${JSON.stringify(SOURCE)},`,
    `  "dates": ${JSON.stringify(history.dates)},`,
    `  "spain": {\n${series("    ", history.spain)}\n  },`,
    `  "provinces": {\n${provinces.join(",\n")}\n  }`,
    "}",
    "",
  ].join("\n");
}
