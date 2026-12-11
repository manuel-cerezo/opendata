// Lógica pura de las aguas subterráneas (sin red), para poder probarla.
//
// El boletín hidrológico del MITECO clasifica cada mes 50 piezómetros de
// referencia: nivel bajo, normal o alto según el percentil de la medida del mes
// entre todas las de su serie (PERCENTRANK de Excel), con cortes en 30 y 70.
// Aquí se toma su clasificación tal cual y se repite la regla con la serie para
// comprobarla y para contar cómo estaban los meses anteriores.

export const LEVELS = ["bajo", "normal", "alto"];
export const TRENDS = ["sube", "estable", "baja"];

/** Meses de la evolución que se publican. */
export const HISTORY_MONTHS = 60;
/** Con menos medidas, el percentil de un mes no dice gran cosa. */
const MIN_VALUES = 60;

const round1 = (value) => Math.round(value * 10) / 10;
const clean = (text) => (text ?? "").trim().replace(/\s+/g, " ");
/** "131030002 Chozas de Abajo" -> "Chozas de Abajo": el código del inventario sobra. */
export const stationName = (raw) => clean(raw).replace(/^\d{6,} /, "") || null;

/** "Nivel bajo" -> "bajo"; "Sin dato" -> null. */
export function parseLevel(raw) {
  const level = clean(raw).toLowerCase().replace(/^nivel /, "");
  if (LEVELS.includes(level)) return level;
  if (level === "sin dato" || level === "") return null;
  throw new Error(`Situación desconocida: ${raw}`);
}

/** "ascendente" -> "sube"; "Sin dato" -> null. */
export function parseTrend(raw) {
  const trend = clean(raw).toLowerCase();
  if (trend === "ascendente") return "sube";
  if (trend === "descendente") return "baja";
  if (trend === "estable") return "estable";
  if (trend === "sin dato" || trend === "") return null;
  throw new Error(`Evolución desconocida: ${raw}`);
}

/**
 * Mes natural ("2025-10") de una fila de la serie. Sale del año hidrológico,
 * que va de octubre a septiembre: el campo del año tiene algún error.
 */
export function monthOf(hydroYear, month) {
  const [first, second] = String(hydroYear).split("-").map(Number);
  if (!Number.isInteger(first) || second !== first + 1 || !(month >= 1 && month <= 12)) {
    throw new Error(`Mes no válido: ${hydroYear} ${month}`);
  }
  return `${month >= 10 ? first : second}-${String(month).padStart(2, "0")}`;
}

/** "2026-08" -> "2026-07". */
export function previousMonth(month, count = 1) {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) - count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** Como PERCENTRANK.INC de Excel: qué parte de los valores queda por debajo, de 0 a 100. */
export function percentRank(values, value) {
  if (values.length < 2) return null;
  const below = values.filter((v) => v < value).length;
  return (100 * below) / (values.length - 1);
}

/** La regla del Ministerio: por debajo del percentil 30, bajo; por encima del 70, alto. */
export function levelOf(percentile) {
  if (percentile === null) return null;
  if (percentile < 30) return "bajo";
  return percentile > 70 ? "alto" : "normal";
}

/** Percentil de la medida de un mes entre todas las de la serie hasta ese mes. */
function rankAt(series, month) {
  const value = series.get(month);
  if (value === undefined) return null;
  const known = [...series].filter(([m]) => m <= month).map(([, v]) => v);
  return known.length >= MIN_VALUES ? percentRank(known, value) : null;
}

/**
 * @param stations  filas de Piezómetros_Situacion_Evolucion_Mensual:
 *                  { code, name, basin, basinCode, province, aquifer, situation, evolution }
 * @param measures  filas de Evolucion_Mensual con medida: { code, hydroYear, month, value } (cota en m)
 * @param updated   fecha ISO en que el Ministerio actualizó la capa
 */
export function buildGroundwater(stations, measures, updated) {
  const series = new Map();
  for (const row of measures) {
    if (row.value == null || !Number.isFinite(row.value)) continue;
    if (!series.has(row.code)) series.set(row.code, new Map());
    series.get(row.code).set(monthOf(row.hydroYear, row.month), row.value);
  }
  for (const [code, values] of series) series.set(code, new Map([...values].sort(([a], [b]) => a.localeCompare(b))));

  // El mes del dato: el último en que midieron la mitad o más de los piezómetros.
  const counts = new Map();
  for (const values of series.values()) for (const m of values.keys()) counts.set(m, (counts.get(m) ?? 0) + 1);
  const month = [...counts].filter(([, n]) => n >= stations.length / 2).map(([m]) => m).sort().at(-1) ?? null;

  const list = stations
    .map((row) => {
      const values = series.get(clean(row.code)) ?? new Map();
      const percentile = month ? rankAt(values, month) : null;
      return {
        code: clean(row.code),
        name: stationName(row.name),
        basin: clean(row.basin),
        basinCode: clean(row.basinCode),
        province: clean(row.province) || null,
        aquifer: clean(row.aquifer) || null,
        level: parseLevel(row.situation),
        trend: parseTrend(row.evolution),
        percentile: percentile === null ? null : round1(percentile),
        lastMonth: [...values.keys()].at(-1) ?? null,
      };
    })
    .sort((a, b) => a.basinCode.localeCompare(b.basinCode) || a.code.localeCompare(b.code));

  const history = [];
  if (month) {
    for (let i = HISTORY_MONTHS - 1; i >= 0; i--) {
      const m = previousMonth(month, i);
      const tally = { bajo: 0, normal: 0, alto: 0, sinDato: 0 };
      for (const station of list) {
        const level = levelOf(rankAt(series.get(station.code) ?? new Map(), m));
        tally[level ?? "sinDato"]++;
      }
      history.push([m, tally.bajo, tally.normal, tally.alto, tally.sinDato]);
    }
  }
  const years = [...series.values()].flatMap((values) => [...values.keys()].slice(0, 1)).map((m) => Number(m.slice(0, 4)));
  return { month, updated, since: years.length ? Math.min(...years) : null, stations: list, history };
}

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { month, updated, stations, history } = snapshot;
  if (!month) return "no hay medidas en la serie";
  if (stations.length < 45) return `solo hay ${stations.length} piezómetros`;
  if (new Set(stations.map((s) => s.code)).size !== stations.length) return "hay piezómetros repetidos";
  const measured = stations.filter((s) => s.level !== null);
  if (measured.length < 30) return `solo ${measured.length} piezómetros tienen dato`;
  if (new Set(stations.map((s) => s.basinCode)).size < 8) return "faltan cuencas";
  if (stations.some((s) => !s.basin || !/^ES\d{3}$/.test(s.basinCode))) return "hay piezómetros sin cuenca";
  // La clasificación del Ministerio tiene que salir de la medida de ese mes.
  const unmeasured = measured.filter((s) => s.percentile === null);
  if (unmeasured.length > 2) return `${unmeasured.length} piezómetros tienen situación pero no medida en ${month}`;
  const odd = measured.filter((s) => s.percentile !== null && levelOf(s.percentile) !== s.level && !nearCut(s.percentile));
  if (odd.length > 2) return `la situación no cuadra con la serie en ${odd.map((s) => s.code).join(", ")}`;
  if (stations.some((s) => s.percentile !== null && (s.percentile < 0 || s.percentile > 100))) return "percentiles imposibles";
  if (history.length !== HISTORY_MONTHS || history.at(-1)[0] !== month) return "la evolución está incompleta";
  if (updated && (updated < `${month}-01` || updated > `${previousMonth(month, -4)}-01`)) {
    return `el dato de ${month} no casa con la fecha de publicación ${updated}`;
  }
  if (published && month < published.month) return "es anterior al ya publicado";
  return null;
}

/** El Ministerio redondea el percentil: en el corte, cualquiera de los dos lados vale. */
const nearCut = (percentile) => Math.abs(percentile - 30) < 1 || Math.abs(percentile - 70) < 1;

/** Un piezómetro y un mes por línea, para que los cambios se lean bien en git. */
export function serialize(snapshot) {
  const stations = snapshot.stations.map((s) => `    ${JSON.stringify(s)}`).join(",\n");
  const history = snapshot.history.map((h) => `    ${JSON.stringify(h)}`).join(",\n");
  return (
    `{\n  "month": ${JSON.stringify(snapshot.month)},\n  "updated": ${JSON.stringify(snapshot.updated)},\n` +
    `  "since": ${JSON.stringify(snapshot.since)},\n  "stations": [\n${stations}\n  ],\n` +
    `  "history": [\n${history}\n  ]\n}\n`
  );
}
