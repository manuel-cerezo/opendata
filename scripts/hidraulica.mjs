// Lógica pura de la electricidad hidráulica (sin red), para poder probarla.

const DAY = 86_400_000;
/** Lo normal es la media de los diez años anteriores. */
export const YEARS = 10;
/** Con menos años, la media no dice gran cosa. */
const MIN_YEARS = 5;
/** Meses completos que se guardan. */
export const MONTHS = 12;
/** REData no da más de 366 días por petición con detalle diario. */
const CHUNK_DAYS = 365;

const round1 = (value) => Math.round(value * 10) / 10;
const mean = (values) => values.reduce((a, v) => a + v, 0) / values.length;

export const addDays = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** Lunes y domingo de la última semana completa antes de `today`. */
export function lastWeek(today) {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
  const start = addDays(today, -weekday - 7);
  return { start, end: addDays(start, 6) };
}

/** Los últimos meses completos antes de `today`, del más antiguo al más reciente: ["2025-12", …]. */
export function lastMonths(today, count = MONTHS) {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - count + i, 1));
    return d.toISOString().slice(0, 7);
  });
}

/** Días que hay que pedir: desde el primer mes de la media más antigua hasta la víspera de `today`. */
export function neededRange(today) {
  const [first] = lastMonths(today);
  return { from: `${Number(first.slice(0, 4)) - YEARS}${first.slice(4)}-01`, to: addDays(today, -1) };
}

/** Tramos de fechas que caben en una petición. */
export function chunks(from, to) {
  const out = [];
  for (let start = from; start <= to; start = addDays(start, CHUNK_DAYS)) {
    const end = addDays(start, CHUNK_DAYS - 1);
    out.push({ start, end: end < to ? end : to });
  }
  return out;
}

/**
 * Los días de una respuesta de REData (estructura de la generación, detalle diario).
 * @returns {{ updated: string | null, days: Map<string, { hydro?: number, total?: number }> }}  en MWh
 */
export function parseDays(body) {
  const days = new Map();
  let updated = null;
  const pick = (item, key) => {
    for (const { value, datetime } of item.attributes.values) {
      if (!Number.isFinite(value)) continue;
      // La fecha va en hora peninsular: "2026-11-01T00:00:00.000+01:00".
      const date = datetime.slice(0, 10);
      days.set(date, { ...days.get(date), [key]: value });
    }
  };
  for (const item of body.included ?? []) {
    const title = item.attributes?.title;
    if (title === "Hidráulica") {
      pick(item, "hydro");
      updated = item.attributes["last-update"]?.slice(0, 10) ?? null;
    } else if (title === "Generación total") {
      pick(item, "total");
    }
  }
  return { updated, days };
}

/** GWh y peso en el total de los días de `start` a `end`, o null si falta alguno. */
function sumDays(days, start, end) {
  let hydro = 0;
  let total = 0;
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const day = days.get(date);
    if (!day || !Number.isFinite(day.hydro) || !Number.isFinite(day.total)) return null;
    hydro += day.hydro;
    total += day.total;
  }
  return { energy: hydro / 1000, share: total > 0 ? (hydro / total) * 100 : null };
}

/** El año pasado y la media de los anteriores, a partir de las cifras de cada año (la primera, la del año pasado). */
function compare(past) {
  const found = past.filter((p) => p !== null).map((p) => p.energy);
  return {
    lastYear: past[0] ? round1(past[0].energy) : null,
    normal: found.length >= MIN_YEARS ? round1(mean(found)) : null,
  };
}

/** Primer día del mes siguiente. */
const nextMonth = (month) => `${addDays(`${month}-01`, 31).slice(0, 7)}-01`;

/**
 * @param days     Map de fecha ISO a { hydro, total } en MWh
 * @param today    fecha ISO de hoy: solo cuentan las semanas y los meses ya terminados
 * @param updated  fecha ISO de la última actualización de Red Eléctrica
 */
export function buildHydro(days, today, updated) {
  const { start, end } = lastWeek(today);
  const week = sumDays(days, start, end);
  // 52 semanas atrás cae en el mismo día de la semana.
  const pastWeeks = Array.from({ length: YEARS }, (_, i) =>
    sumDays(days, addDays(start, -364 * (i + 1)), addDays(end, -364 * (i + 1))),
  );

  const months = lastMonths(today).map((month) => {
    const range = (m) => sumDays(days, `${m}-01`, addDays(nextMonth(m), -1));
    const current = range(month);
    const year = Number(month.slice(0, 4));
    const past = Array.from({ length: YEARS }, (_, i) => range(`${year - i - 1}${month.slice(4)}`));
    return {
      month,
      energy: current ? round1(current.energy) : null,
      share: current?.share != null ? round1(current.share) : null,
      ...compare(past),
    };
  });

  return {
    updated,
    years: YEARS,
    week: {
      start,
      end,
      energy: week ? round1(week.energy) : null,
      share: week?.share != null ? round1(week.share) : null,
      ...compare(pastWeeks),
    },
    months,
  };
}

const plausible = (item, max) =>
  Number.isFinite(item.energy) && item.energy > 0 && item.energy < max && Number.isFinite(item.share) && item.share < 70;

/** Motivo para NO publicar el dato, o null si es razonable. */
export function findProblem(snapshot, published) {
  const { week, months } = snapshot;
  if (!snapshot.updated) return "no se sabe cuándo se actualizaron los datos";
  if (week.energy === null) return `faltan días de la semana del ${week.start}`;
  // España produce con agua entre 20.000 y 45.000 GWh al año: unos 400 a 900 a la semana.
  if (!plausible(week, 4000) || week.energy < 30) return `la semana del ${week.start} da ${week.energy} GWh`;
  if (week.normal === null) return `no hay con qué comparar la semana del ${week.start}`;
  if (months.length !== MONTHS) return `hay ${months.length} meses`;
  const missing = months.filter((m) => m.energy === null);
  if (missing.length > 0) return `faltan días de ${missing.map((m) => m.month).join(", ")}`;
  const odd = months.filter((m) => !plausible(m, 15_000) || m.energy < 150);
  if (odd.length > 0) return `cifras raras en ${odd.map((m) => m.month).join(", ")}`;
  const unmatched = months.filter((m) => m.normal === null);
  if (unmatched.length > 0) return `no hay con qué comparar ${unmatched.map((m) => m.month).join(", ")}`;
  if (published && week.end < published.week.end) return "es anterior al ya publicado";
  return null;
}

/** Un mes por línea, para que los cambios se lean bien en git. */
export function serialize(snapshot) {
  const rows = snapshot.months.map((m) => `    ${JSON.stringify(m)}`).join(",\n");
  return [
    "{",
    `  "updated": ${JSON.stringify(snapshot.updated)},`,
    `  "years": ${snapshot.years},`,
    `  "week": ${JSON.stringify(snapshot.week)},`,
    `  "months": [\n${rows}\n  ]`,
    "}",
    "",
  ].join("\n");
}
