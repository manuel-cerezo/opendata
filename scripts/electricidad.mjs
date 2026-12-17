// Lógica pura de la electricidad de toda España (sin red), para poder probarla:
// de qué fuentes sale cada semana, cuánta es renovable y cuánta se consume.
import { addDays, lastWeek } from "./hidraulica.mjs";

/** Lo normal es la media de los cinco años anteriores: la mezcla cambia deprisa y diez años dirían poco. */
export const YEARS = 5;
/** Con menos años, la media no dice gran cosa. */
const MIN_YEARS = 3;
/** Semanas completas que se guardan. */
export const WEEKS = 52;
/** 52 semanas atrás cae en el mismo día de la semana. */
const YEAR_DAYS = 364;

/**
 * Las fuentes que se muestran, en orden. Red Eléctrica da unas quince tecnologías:
 * las pequeñas van juntas. Lo que no esté aquí cae en «otras», según sea renovable o no.
 */
export const SOURCES = [
  { key: "eolica", renewable: true, titles: ["Eólica", "Hidroeólica"] },
  { key: "solar", renewable: true, titles: ["Solar fotovoltaica", "Solar térmica"] },
  { key: "hidraulica", renewable: true, titles: ["Hidráulica"] },
  { key: "otrasRenovables", renewable: true, titles: [] },
  { key: "nuclear", renewable: false, titles: ["Nuclear"] },
  { key: "cicloCombinado", renewable: false, titles: ["Ciclo combinado"] },
  { key: "cogeneracion", renewable: false, titles: ["Cogeneración"] },
  { key: "otrasNoRenovables", renewable: false, titles: [] },
];

const TOTAL = "Generación total";
const DEMAND = "Demanda";

const round1 = (value) => Math.round(value * 10) / 10;
const mean = (values) => values.reduce((a, v) => a + v, 0) / values.length;

/** La fuente de una tecnología de Red Eléctrica. */
export function sourceOf(title, type) {
  const known = SOURCES.find((s) => s.titles.includes(title));
  if (known) return known.key;
  return type === "Renovable" ? "otrasRenovables" : "otrasNoRenovables";
}

/** Las 52 semanas completas antes de `today`, de la más antigua a la última: [{ start, end }]. */
export function lastWeeks(today, count = WEEKS) {
  const { start } = lastWeek(today);
  return Array.from({ length: count }, (_, i) => {
    const first = addDays(start, -7 * (count - 1 - i));
    return { start: first, end: addDays(first, 6) };
  });
}

/**
 * Lo que hay que pedir a REData: un tramo seguido con las 52 semanas y las mismas un año antes,
 * y sueltas las semanas de los años anteriores con las que se calcula lo normal de la última.
 */
export function neededRanges(today) {
  const weeks = lastWeeks(today);
  const last = weeks.at(-1);
  const pastWeeks = Array.from({ length: YEARS - 1 }, (_, i) => ({
    start: addDays(last.start, -YEAR_DAYS * (i + 2)),
    end: addDays(last.end, -YEAR_DAYS * (i + 2)),
  }));
  return { from: addDays(weeks[0].start, -YEAR_DAYS), to: last.end, pastWeeks };
}

/**
 * Los días de una respuesta de REData, de la estructura de la generación o de la evolución de la demanda.
 * @returns {{ updated: string | null, days: Map<string, Record<string, number>> }}  en MWh, por fuente,
 *   con `total` (toda la generación) y `demand`
 */
export function parseDays(body) {
  const days = new Map();
  let updated = null;
  for (const item of body.included ?? []) {
    const { title, type, values } = item.attributes ?? {};
    if (!Array.isArray(values)) continue;
    const key = title === TOTAL ? "total" : title === DEMAND ? "demand" : type === "total" ? null : sourceOf(title, type);
    if (!key) continue;
    const update = item.attributes["last-update"]?.slice(0, 10);
    if (update && (!updated || update > updated)) updated = update;
    for (const { value, datetime } of values) {
      if (!Number.isFinite(value)) continue;
      // La fecha va en hora peninsular: "2026-11-01T00:00:00.000+01:00".
      const date = datetime.slice(0, 10);
      const day = days.get(date) ?? {};
      day[key] = (day[key] ?? 0) + value;
      days.set(date, day);
    }
  }
  return { updated, days };
}

/** Junta en `into` los días de otra respuesta (generación y demanda llegan por separado). */
export function mergeDays(into, days) {
  for (const [date, day] of days) into.set(date, { ...into.get(date), ...day });
  return into;
}

/**
 * GWh de cada fuente, del total y de la demanda de `start` a `end`, con el porcentaje renovable,
 * o null si falta algún día. Las tecnologías pequeñas a veces no traen todos los días: cuentan cero.
 */
export function sumWeek(days, start, end) {
  const mix = Object.fromEntries(SOURCES.map((s) => [s.key, 0]));
  let total = 0;
  let demand = 0;
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const day = days.get(date);
    if (!day || !Number.isFinite(day.total) || !Number.isFinite(day.demand)) return null;
    total += day.total;
    demand += day.demand;
    for (const s of SOURCES) mix[s.key] += day[s.key] ?? 0;
  }
  const renewable = SOURCES.filter((s) => s.renewable).reduce((sum, s) => sum + mix[s.key], 0);
  return {
    total: total / 1000,
    demand: demand / 1000,
    renewable: total > 0 ? (renewable / total) * 100 : null,
    mix: Object.fromEntries(SOURCES.map((s) => [s.key, mix[s.key] / 1000])),
  };
}

const roundWeek = (week) => ({
  total: round1(week.total),
  demand: round1(week.demand),
  renewable: round1(week.renewable),
  mix: Object.fromEntries(Object.entries(week.mix).map(([k, v]) => [k, round1(v)])),
});

/** La media de las semanas encontradas, o null si son muy pocas. */
function average(weeks) {
  const found = weeks.filter((w) => w !== null && w.renewable !== null);
  if (found.length < MIN_YEARS) return null;
  return roundWeek({
    total: mean(found.map((w) => w.total)),
    demand: mean(found.map((w) => w.demand)),
    renewable: mean(found.map((w) => w.renewable)),
    mix: Object.fromEntries(SOURCES.map((s) => [s.key, mean(found.map((w) => w.mix[s.key]))])),
  });
}

/**
 * @param days     Map de fecha ISO a MWh por fuente, `total` y `demand`
 * @param today    fecha ISO de hoy: solo cuentan las semanas ya terminadas
 * @param updated  fecha ISO de la última actualización de Red Eléctrica
 */
export function buildElectricity(days, today, updated) {
  const weeks = lastWeeks(today).map(({ start, end }) => {
    const week = sumWeek(days, start, end);
    const before = sumWeek(days, addDays(start, -YEAR_DAYS), addDays(end, -YEAR_DAYS));
    return {
      start,
      end,
      ...(week && week.renewable !== null ? roundWeek(week) : { total: null, demand: null, renewable: null, mix: null }),
      lastYear: before && before.renewable !== null ? { demand: round1(before.demand), renewable: round1(before.renewable) } : null,
    };
  });

  const { start, end } = weeks.at(-1);
  const past = Array.from({ length: YEARS }, (_, i) =>
    sumWeek(days, addDays(start, -YEAR_DAYS * (i + 1)), addDays(end, -YEAR_DAYS * (i + 1))),
  );
  const lastYear = past[0] && past[0].renewable !== null ? roundWeek(past[0]) : null;

  return { updated, years: YEARS, lastYear, normal: average(past), weeks };
}

const between = (value, min, max) => Number.isFinite(value) && value > min && value < max;

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { weeks, normal } = snapshot;
  if (!snapshot.updated) return "no se sabe cuándo se actualizaron los datos";
  if (weeks.length !== WEEKS) return `hay ${weeks.length} semanas`;
  const missing = weeks.filter((w) => w.total === null);
  if (missing.length > 0) return `faltan días de las semanas del ${missing.map((w) => w.start).join(", ")}`;
  // España produce y consume entre 4.000 y 6.500 GWh a la semana.
  const odd = weeks.filter(
    (w) =>
      !between(w.total, 2500, 10_000) ||
      !between(w.demand, 2500, 10_000) ||
      !between(w.renewable, 10, 95) ||
      Object.values(w.mix).some((v) => !Number.isFinite(v) || v < 0),
  );
  if (odd.length > 0) return `cifras raras en las semanas del ${odd.map((w) => w.start).join(", ")}`;
  // Las fuentes tienen que sumar el total.
  const unbalanced = weeks.filter((w) => Math.abs(Object.values(w.mix).reduce((a, v) => a + v, 0) - w.total) > w.total * 0.02);
  if (unbalanced.length > 0) return `las fuentes no suman el total en ${unbalanced.map((w) => w.start).join(", ")}`;
  const last = weeks.at(-1);
  if (!normal) return `no hay con qué comparar la semana del ${last.start}`;
  if (!snapshot.lastYear || !last.lastYear) return `falta la semana de hace un año del ${last.start}`;
  if (published && last.end < published.weeks.at(-1).end) return "es anterior al ya publicado";
  return null;
}

/** Una semana por línea, para que los cambios se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.weeks.map((w) => `    ${JSON.stringify(w)}`).join(",\n");
  return [
    "{",
    `  "updated": ${JSON.stringify(snapshot.updated)},`,
    `  "years": ${snapshot.years},`,
    `  "lastYear": ${JSON.stringify(snapshot.lastYear)},`,
    `  "normal": ${JSON.stringify(snapshot.normal)},`,
    `  "weeks": [\n${rows}\n  ]`,
    "}",
    "",
  ].join("\n");
}
