// Lógica pura de la lluvia acumulada del año hidrológico (sin red), para poder probarla.
//
// El año hidrológico empieza el 1 de octubre. Pluviometros_Total numera las semanas
// de cada año con Orden_Semana: la 1 es la primera de octubre. Sigue la semana del
// calendario, así que los años sin semana 53 no tienen la 14 y las mismas semanas
// cubren las mismas fechas en todos los años.

import { stationName } from "./lluvia.mjs";

/** Con menos años completos, la media de una estación no dice gran cosa. */
export const MIN_YEARS = 10;
/** Semana que solo existe en los años de 53 semanas (ver arriba). */
const LEAP_WEEK = 14;
/** Zonas del boletín fuera de la península: no cuentan en la cifra de la península. */
export const OUTSIDE_PENINSULA = new Set(["Islas Baleares", "Islas Canarias", "Ceuta", "Melilla"]);

const round1 = (value) => Math.round(value * 10) / 10;
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/** "2026 - 2027" -> 2026 */
export const hydroYear = (label) => Number(String(label).trim().slice(0, 4));

/**
 * Suma la lluvia por estación y año como lo hace ArcGIS en la consulta agrupada: SUM y
 * COUNT ignoran los nulos. Sirve para las semanas con copias del Ministerio, que se
 * dejan fuera de esa consulta y se suman aquí con una sola fila por estación y fecha.
 * @param rows  { id, name, zone, year, rain }
 * @returns     { id, name, zone, year, rain, count }, como las filas de la consulta
 */
export function sumRainRows(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row.id, row.name, row.zone, row.year]);
    const sum = groups.get(key) ?? { id: row.id, name: row.name, zone: row.zone, year: row.year, rain: null, count: 0 };
    if (row.rain != null) {
      sum.rain = (sum.rain ?? 0) + row.rain;
      sum.count++;
    }
    groups.set(key, sum);
  }
  return [...groups.values()];
}

/** Semanas de la 1 a la `last` que faltan en `present` (la 14 puede faltar: ver arriba). */
export function missingWeeks(present, last) {
  const missing = [];
  for (let week = 1; week <= last; week++) if (week !== LEAP_WEEK && !present.has(week)) missing.push(week);
  return missing;
}

/**
 * @param weeks   una fila por año y semana de Pluviometros_Total: { year, week, date } (date: ISO, la más reciente)
 * @param totals  suma por estación y año de las semanas 1 a la última de este año:
 *                { id, name, zone, year, rain, count } (count: semanas con dato)
 */
export function buildRainYear(weeks, totals) {
  if (weeks.length === 0) throw new Error("no hay semanas");
  const latest = weeks.reduce((a, b) => (b.date > a.date ? b : a));
  const year = latest.year;
  const last = Math.max(...weeks.filter((w) => w.year === year).map((w) => w.week));

  // Semanas publicadas de cada año hasta la misma altura del año.
  const published = new Map();
  for (const { year: y, week } of weeks) {
    if (week > last) continue;
    if (!published.has(y)) published.set(y, new Set());
    published.get(y).add(week);
  }
  const gaps = missingWeeks(published.get(year), last);
  // Un año al que le falta una semana entera no vale como referencia.
  const fullYears = new Set([...published].filter(([y, w]) => y < year && missingWeeks(w, last).length === 0).map(([y]) => y));

  // Una estación puede salir en dos filas si cambió de nombre a mitad de año.
  const byStation = new Map();
  for (const row of totals) {
    if (!Number.isFinite(row.rain)) continue;
    if (!byStation.has(row.id)) byStation.set(row.id, { years: new Map() });
    const station = byStation.get(row.id);
    const sum = station.years.get(row.year) ?? { rain: 0, count: 0 };
    station.years.set(row.year, { rain: sum.rain + row.rain, count: sum.count + row.count });
    if (!station.year || row.year >= station.year) Object.assign(station, { year: row.year, name: row.name, zone: row.zone });
  }

  const stations = [...byStation]
    // Las que dieron dato este año o el anterior: si una deja de darlo, se nota.
    .filter(([, s]) => s.year >= year - 1)
    .map(([id, s]) => {
      const own = s.years.get(year);
      const complete = (y) => s.years.get(y)?.count === published.get(y)?.size;
      const past = [...fullYears].filter(complete).map((y) => s.years.get(y).rain);
      return {
        id,
        name: stationName(s.name),
        zone: s.zone.trim(),
        // Sin dato si le falta alguna semana: lo que cayó esa semana no se sabe.
        rain: own && gaps.length === 0 && complete(year) ? round1(own.rain) : null,
        normal: past.length >= MIN_YEARS ? round1(mean(past)) : null,
        years: past.length,
      };
    })
    .sort((a, b) => a.id - b.id);

  const zoneNames = [...new Set(stations.map((s) => s.zone))].sort((a, b) => a.localeCompare(b, "es"));
  return {
    date: latest.date,
    start: `${year}-10-01`,
    weeks: published.get(year).size,
    missing: gaps,
    since: fullYears.size ? Math.min(...fullYears) : null,
    peninsula: aggregate(stations.filter((s) => !OUTSIDE_PENINSULA.has(s.zone))),
    zones: zoneNames.map((zone) => ({ zone, ...aggregate(stations.filter((s) => s.zone === zone)) })),
    stations,
  };
}

/**
 * Media de las estaciones con dato este año y con su media de otros años, siempre
 * las mismas en las dos cifras. Sin cifra si falta más de la mitad.
 */
export function aggregate(stations) {
  const used = stations.filter((s) => s.rain !== null && s.normal !== null);
  const enough = used.length > 0 && used.length * 2 >= stations.length;
  return {
    rain: enough ? round1(mean(used.map((s) => s.rain))) : null,
    normal: enough ? round1(mean(used.map((s) => s.normal))) : null,
    stations: used.length,
    of: stations.length,
  };
}

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { stations, peninsula } = snapshot;
  if (snapshot.missing.length > 0) return `faltan las semanas ${snapshot.missing.join(", ")} de este año`;
  if (stations.length < 55) return `solo hay ${stations.length} estaciones`;
  if (new Set(stations.map((s) => s.id)).size !== stations.length) return "hay estaciones repetidas";
  const invalid = stations.filter((s) => s.rain !== null && (s.rain < 0 || s.rain > 6000));
  if (invalid.length > 0) return `valores no válidos: ${invalid.map((s) => s.name).join(", ")}`;
  const complete = stations.filter((s) => s.rain !== null && s.normal !== null);
  if (complete.length < stations.length * 0.9) return `solo ${complete.length} de ${stations.length} estaciones tienen todos los datos`;
  if (peninsula.rain === null) return "no hay cifra de la península";
  if (!stations.some((s) => s.zone === "Islas Canarias" && s.rain !== null)) return "no hay ninguna estación en Canarias";
  if (published && snapshot.date < published.date) return "es anterior al ya publicado";
  return null;
}

/** Una estación por línea, para que los cambios semanales se lean bien en git. */
export function serialize(snapshot) {
  const lines = (items) => items.map((item) => `    ${JSON.stringify(item)}`).join(",\n");
  const head = ["date", "start", "weeks", "since", "peninsula"]
    .map((key) => `  ${JSON.stringify(key)}: ${JSON.stringify(snapshot[key])}`)
    .join(",\n");
  return `{\n${head},\n  "zones": [\n${lines(snapshot.zones)}\n  ],\n  "stations": [\n${lines(snapshot.stations)}\n  ]\n}\n`;
}
