// Lógica pura de la temperatura de la semana (sin red), para poder probarla.
// La usa scripts/actualizar-temperatura.mjs con los datos de AEMET OpenData.

const DAY = 86_400_000;
/** Días de la semana que tiene que tener una estación para dar su media. */
export const MIN_DAYS = 6;
/** Parte de las estaciones que tiene que tener dato para dar por buena una fecha. */
const MIN_SHARE = 0.8;

const round1 = (value) => Math.round(value * 10) / 10;

const place = (name, code, basin, station, id, lat, lon, normalsId) => ({
  name,
  code,
  basin,
  station,
  id,
  ...(normalsId ? { normalsId } : {}),
  lat,
  lon,
});

/**
 * Cada capital de provincia (con su código del INE) y las islas que no tienen capital, con la
 * estación de AEMET más cercana que tiene normales 1991-2020 y da datos diarios. `basin` es la
 * cuenca del boletín de embalses o la ficha de la isla, Ceuta o Melilla (src/lib/islands.ts).
 * Oviedo y Santander dan datos con la estación automática (X) del mismo sitio que el
 * observatorio de siempre, que es la que tiene las normales (`normalsId`).
 */
export const PLACES = [
  place("Vitoria", "01", "Ebro", "Vitoria, aeropuerto de Foronda", "9091O", 42.8819, -2.735),
  place("Albacete", "02", "Júcar", "Albacete", "8178D", 39.0056, -1.8622),
  place("Alicante", "03", "Júcar", "Alicante", "8025", 38.3725, -0.4942),
  place("Almería", "04", "Cuenca Mediterránea Andaluza", "Almería, aeropuerto", "6325O", 36.8464, -2.3569),
  place("Ávila", "05", "Duero", "Ávila", "2444", 40.6592, -4.6797),
  place("Badajoz", "06", "Guadiana", "Badajoz", "4478X", 38.8861, -7.0094),
  place("Palma", "07", "Islas Baleares", "Palma, puerto", "B228", 39.5542, 2.6253),
  place("Barcelona", "08", "Cuencas Internas de Cataluña", "Barcelona, aeropuerto", "0076", 41.2917, 2.0606),
  place("Burgos", "09", "Duero", "Burgos, aeropuerto", "2331", 42.3569, -3.6203),
  place("Cáceres", "10", "Tajo", "Cáceres", "3469A", 39.4714, -6.3389),
  place("Cádiz", "11", "Guadalete-Barbate", "Cádiz", "5973", 36.4997, -6.2578),
  place("Castellón", "12", "Júcar", "Castellón, Almassora", "8500A", 39.9572, -0.0719),
  place("Ciudad Real", "13", "Guadiana", "Ciudad Real", "4121", 38.9892, -3.9203),
  place("Córdoba", "14", "Guadalquivir", "Córdoba, aeropuerto", "5402", 37.8489, -4.8467),
  place("A Coruña", "15", "Galicia Costa", "A Coruña", "1387", 43.3658, -8.4214),
  place("Cuenca", "16", "Júcar", "Cuenca", "8096", 40.0672, -2.1319),
  place("Girona", "17", "Cuencas Internas de Cataluña", "Girona, aeropuerto", "0367", 41.9114, 2.7631),
  place("Granada", "18", "Guadalquivir", "Granada, base aérea", "5514", 37.1372, -3.6314),
  // La de Guadalajara no tiene normales: la más cercana que las tiene es la de Torrejón.
  place("Guadalajara", "19", "Tajo", "Torrejón de Ardoz", "3175", 40.4886, -3.4436),
  place("San Sebastián", "20", "Cantábrico Oriental", "San Sebastián, Igueldo", "1024E", 43.3064, -2.0411),
  place("Huelva", "21", "Tinto, Odiel y Piedras", "Huelva", "4642E", 37.2783, -6.9117),
  place("Huesca", "22", "Ebro", "Huesca, aeropuerto", "9898", 42.0844, -0.3256),
  place("Jaén", "23", "Guadalquivir", "Jaén", "5270B", 37.7775, -3.8092),
  place("León", "24", "Duero", "León, Virgen del Camino", "2661", 42.5883, -5.6511),
  place("Lleida", "25", "Ebro", "Lleida", "9771C", 41.6261, 0.5981),
  place("Logroño", "26", "Ebro", "Logroño, aeropuerto", "9170", 42.4522, -2.3311),
  place("Lugo", "27", "Miño-Sil", "Lugo", "1518A", 42.9983, -7.5525),
  place("Madrid", "28", "Tajo", "Madrid, Retiro", "3195", 40.4114, -3.6778),
  place("Málaga", "29", "Cuenca Mediterránea Andaluza", "Málaga", "6156X", 36.7178, -4.4817),
  place("Murcia", "30", "Segura", "Murcia", "7178I", 38.0019, -1.1708),
  place("Pamplona", "31", "Ebro", "Pamplona, aeropuerto", "9263D", 42.7769, -1.65),
  place("Ourense", "32", "Miño-Sil", "Ourense", "1690A", 42.3253, -7.8597),
  place("Oviedo", "33", "Cantábrico Occidental", "Oviedo", "1249X", 43.3533, -5.8739, "1249I"),
  place("Palencia", "34", "Duero", "Autilla del Pino", "2400E", 41.9956, -4.6028),
  place("Las Palmas de Gran Canaria", "35", "Gran Canaria", "Gran Canaria, aeropuerto", "C649I", 27.9178, -15.3953),
  place("Pontevedra", "36", "Galicia Costa", "Pontevedra", "1484C", 42.4383, -8.6158),
  place("Salamanca", "37", "Duero", "Salamanca, aeropuerto", "2867", 40.9594, -5.4983),
  place("Santa Cruz de Tenerife", "38", "Tenerife", "Santa Cruz de Tenerife", "C449C", 28.4633, -16.2553),
  place("Santander", "39", "Cantábrico Occidental", "Santander", "1111X", 43.4911, -3.8006, "1111"),
  place("Segovia", "40", "Duero", "Segovia", "2465", 40.9453, -4.1264),
  place("Sevilla", "41", "Guadalquivir", "Sevilla, aeropuerto", "5783", 37.4167, -5.8792),
  place("Soria", "42", "Duero", "Soria", "2030", 41.775, -2.4831),
  place("Tarragona", "43", "Cuencas Internas de Cataluña", "Reus, aeropuerto", "0016A", 41.145, 1.1636),
  place("Teruel", "44", "Júcar", "Teruel", "8368U", 40.3508, -1.1242),
  place("Toledo", "45", "Tajo", "Toledo", "3260B", 39.8847, -4.0453),
  place("Valencia", "46", "Júcar", "Valencia", "8416", 39.4806, -0.3664),
  place("Valladolid", "47", "Duero", "Valladolid", "2422", 41.6406, -4.7542),
  place("Bilbao", "48", "Cuencas Internas del País Vasco", "Bilbao, aeropuerto", "1082", 43.2981, -2.9064),
  place("Zamora", "49", "Duero", "Zamora", "2614", 41.5156, -5.7353),
  place("Zaragoza", "50", "Ebro", "Zaragoza, aeropuerto", "9434", 41.6606, -1.0042),
  place("Ceuta", "51", "Ceuta", "Ceuta", "5000C", 35.8886, -5.3469),
  place("Melilla", "52", "Melilla", "Melilla", "6000A", 35.2764, -2.9564),
  // Las islas sin capital de provincia, con la estación de su aeropuerto o de su capital.
  place("Lanzarote", null, "Lanzarote", "Lanzarote, aeropuerto", "C029O", 28.9519, -13.6003),
  place("Fuerteventura", null, "Fuerteventura", "Fuerteventura, aeropuerto", "C249I", 28.4447, -13.8631),
  place("La Gomera", null, "La Gomera", "San Sebastián de La Gomera", "C329Z", 28.0897, -17.1114),
  place("La Palma", null, "La Palma", "La Palma, aeropuerto", "C139E", 28.6331, -17.755),
  place("El Hierro", null, "El Hierro", "El Hierro, aeropuerto", "C929I", 27.8189, -17.8889),
];

/** La estación cuyas normales valen para un lugar. */
export const normalsIdOf = (p) => p.normalsId ?? p.id;

/** "7,6" → 7.6; "" o "Ip" (inapreciable) → null. */
export function parseNumber(text) {
  if (text == null) return null;
  const value = Number(String(text).trim().replace(",", "."));
  return String(text).trim() === "" || !Number.isFinite(value) ? null : value;
}

/** "2026-12-14" → "2026-12-08", sumando días a una fecha ISO. */
export function addDays(date, days) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

/** Día del año que va de 0 a 365 (366 en bisiesto). */
const dayOfYear = (date) => (Date.parse(`${date}T00:00:00Z`) - Date.UTC(Number(date.slice(0, 4)), 0, 1)) / DAY;

/**
 * Lo normal de un día: las normales son medias de cada mes, y se reparten por los días
 * en línea recta entre el centro de un mes y el del siguiente (también de diciembre a enero).
 * @param monthly  las doce medias mensuales, de enero a diciembre
 */
export function dailyNormal(monthly, date) {
  const year = Number(date.slice(0, 4));
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  const length = leap ? 366 : 365;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  // El centro de cada mes, en días desde el 1 de enero.
  const centers = [];
  let start = 0;
  for (const d of days) {
    centers.push(start + d / 2);
    start += d;
  }
  const t = dayOfYear(date) + 0.5;
  let i = centers.findIndex((c) => c > t) - 1;
  if (i === -2) i = 11; // Después del centro de diciembre.
  const j = (i + 1) % 12;
  const from = i === -1 ? centers[11] - length : centers[i];
  const to = i === 11 ? centers[0] + length : centers[j];
  const a = monthly[i === -1 ? 11 : i];
  const b = monthly[j];
  return a + ((b - a) * (t - from)) / (to - from);
}

/**
 * El último día con temperatura en casi todas las estaciones: AEMET publica los diarios con
 * unos días de retraso, y no todas a la vez.
 * @param rows  filas de los diarios: { id, date, temp }
 */
export function lastDay(rows, ids) {
  const wanted = new Set(ids);
  const count = new Map();
  for (const r of rows) {
    if (!wanted.has(r.id) || r.temp == null) continue;
    count.set(r.date, (count.get(r.date) ?? 0) + 1);
  }
  const good = [...count].filter(([, n]) => n >= wanted.size * MIN_SHARE).map(([date]) => date);
  return good.length ? good.sort().at(-1) : null;
}

/**
 * La media de los siete días que acaban en `to` en cada lugar, y lo normal de esos mismos días.
 * @param places   lugares, cada uno con la estación de AEMET (`id`)
 * @param normals  { [id]: [12 medias mensuales] }
 * @param rows     filas de los diarios: { id, date, temp }
 */
export function buildTemperature(places, normals, rows, to) {
  const from = addDays(to, -6);
  const byStation = new Map();
  for (const r of rows) {
    if (r.temp == null || r.date < from || r.date > to) continue;
    if (!byStation.has(r.id)) byStation.set(r.id, new Map());
    byStation.get(r.id).set(r.date, r.temp);
  }
  return {
    from,
    to,
    places: places.map((place) => {
      const days = byStation.get(place.id) ?? new Map();
      const monthly = normals[normalsIdOf(place)];
      const enough = days.size >= MIN_DAYS && Array.isArray(monthly) && monthly.length === 12;
      // Lo normal de los mismos días que tienen dato, para comparar lo mismo con lo mismo.
      const dates = [...days.keys()];
      const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
      return {
        ...place,
        temp: enough ? round1(mean([...days.values()])) : null,
        normal: enough ? round1(mean(dates.map((date) => dailyNormal(monthly, date)))) : null,
      };
    }),
    normals,
  };
}

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published, today) {
  const { places, to } = snapshot;
  const withData = places.filter((p) => p.temp !== null);
  if (withData.length < places.length * MIN_SHARE) return `solo hay dato en ${withData.length} de ${places.length} lugares`;
  const odd = withData.filter((p) => p.temp < -25 || p.temp > 40 || Math.abs(p.temp - p.normal) > 15);
  if (odd.length) return `valores inverosímiles: ${odd.map((p) => `${p.name} ${p.temp} °C`).join(", ")}`;
  if (new Set(places.map((p) => p.name)).size !== places.length) return "hay lugares repetidos";
  if (today && to < addDays(today, -21)) return `la última semana con datos acaba el ${to}, hace más de tres semanas`;
  if (published && to < published.to) return "es anterior a la ya publicada";
  return null;
}

/** Un lugar por línea, para que los cambios se lean bien en git. */
export function serialize(snapshot) {
  const places = snapshot.places.map((p) => `    ${JSON.stringify(p)}`).join(",\n");
  const normals = Object.keys(snapshot.normals)
    .sort()
    .map((id) => `    ${JSON.stringify(id)}: ${JSON.stringify(snapshot.normals[id])}`)
    .join(",\n");
  return (
    `{\n  "from": ${JSON.stringify(snapshot.from)},\n  "to": ${JSON.stringify(snapshot.to)},\n` +
    `  "places": [\n${places}\n  ],\n  "normals": {\n${normals}\n  }\n}\n`
  );
}
