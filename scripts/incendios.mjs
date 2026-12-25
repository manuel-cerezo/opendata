// Lógica pura de la superficie quemada por incendios (OD-58): de las estadísticas de EFFIS al JSON
// que sirve la web.
import { FIRST_YEAR, YEAR_WEEKS, weekDates } from "../src/constants/wildfires.ts";

export const SOURCE = {
  publisher: "EFFIS (Copernicus)",
  title: "EFFIS Statistics Portal",
  url: "https://forest-fire.emergency.copernicus.eu/apps/effis.statistics/seasonaltrend/ESP",
  method: "https://forest-fire.emergency.copernicus.eu/about-effis/technical-background/rapid-damage-assessment",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  terms: "https://forest-fire.emergency.copernicus.eu/about-effis/data-license",
};

/** Más peso que este no se publica: hoy son unos 6 KB y crece menos de 0,5 KB al año. */
export const MAX_BYTES = 20_000;

const sum = (values) => values.reduce((total, v) => total + (v ?? 0), 0);
const isArea = (value) => Number.isInteger(value) && value >= 0;
const DAY = 86_400_000;

/** {2006: 118368, …}: lo que ha ardido cada año, de `estimatesbycountry`. */
export function readTotals(raw) {
  if (!Array.isArray(raw) || !raw.length) throw new Error("los totales de cada año vienen vacíos");
  return Object.fromEntries(
    raw.map(({ year, ba }) => {
      if (!Number.isInteger(year) || !isArea(ba)) throw new Error(`total anual raro: ${year}, ${ba}`);
      return [year, ba];
    }),
  );
}

/**
 * Las hectáreas de cada semana de un año, de `weekly`. null es que la fuente aún no la ha publicado;
 * 0, que no vio arder nada. Las fechas vienen siempre con el año en curso, se pida el que se pida:
 * solo se comprueba que el día sea el que esperamos.
 */
export function readWeeks(raw, year) {
  const rows = raw?.banfweekly;
  const cumulative = raw?.banfcumulative;
  if (rows?.length !== YEAR_WEEKS || cumulative?.length !== YEAR_WEEKS) throw new Error(`${year} no trae ${YEAR_WEEKS} semanas`);
  let total = 0;
  return rows.map((row, i) => {
    const week = i + 1;
    if (row.week !== week || row.iso3 !== "ESP") throw new Error(`se esperaba la semana ${week} de España y viene la ${row.week} de ${row.iso3}`);
    if (row.min_year !== FIRST_YEAR) throw new Error(`la serie ya no empieza en ${FIRST_YEAR}, sino en ${row.min_year}`);
    const [, y, month, day] = String(row.mddate).match(/^(\d{4})(\d{2})(\d{2})$/) ?? [];
    // Un día de margen, por los años bisiestos.
    if (!y || Math.abs(Date.UTC(y, month - 1, day) - Date.parse(weekDates(Number(y), week).end)) > DAY) {
      throw new Error(`la semana ${week} acaba en ${row.mddate}`);
    }
    if (row.area_ha === null) return null;
    if (!isArea(row.area_ha)) throw new Error(`superficie rara en la semana ${week} de ${year}: ${row.area_ha}`);
    total += row.area_ha;
    if (cumulative[i].area_ha !== total) throw new Error(`en la semana ${week} de ${year}, el acumulado es ${cumulative[i].area_ha} y las semanas suman ${total}`);
    return row.area_ha;
  });
}

/**
 * Las semanas ya terminadas y publicadas. La que está en marcha no cuenta aunque traiga algo: estaría a
 * medias. Un hueco entre dos semanas con dato es un error, no un cero.
 */
export function closedWeeks(values, year, today) {
  const closed = values.filter((_, i) => weekDates(year, i + 1).end < today);
  const first = closed.indexOf(null);
  if (first === -1) return closed;
  if (closed.slice(first).some((v) => v !== null)) throw new Error(`falta la semana ${first + 1} de ${year} y hay otras posteriores`);
  return closed.slice(0, first);
}

/** Los años ya cerrados que hay que volver a pedir: los que no tenemos y aquellos cuyo total ha cambiado. */
export function staleYears(history, totals, year) {
  const years = Array.from({ length: year - FIRST_YEAR }, (_, i) => FIRST_YEAR + i);
  return years.filter((y) => !history?.[y] || history[y].total !== totals[y]);
}

/** Media de lo quemado hasta esa semana en los años cerrados. */
export const meanUntil = (history, weeks) => {
  const years = Object.values(history);
  return sum(years.map((y) => sum(y.weeks.slice(0, weeks)))) / years.length;
};

/** El JSON de la web: las semanas del año en curso y, de cada año cerrado, su total y sus semanas. */
export function buildWildfires({ year, weeks, history }) {
  if (!weeks.length) throw new Error(`${year} no tiene ninguna semana`);
  return { source: SOURCE, unit: "ha", year, until: weekDates(year, weeks.length).end, weeks, history };
}

/** Motivo para NO publicar los datos, o null si son completos y razonables. */
export function findProblem(data, published) {
  const { year, weeks, history } = data;
  const years = Object.keys(history).map(Number);
  if (years.length !== year - FIRST_YEAR || years.some((y, i) => y !== FIRST_YEAR + i)) return `no están todos los años de ${FIRST_YEAR} a ${year - 1}`;
  for (const y of years) {
    const { total, weeks: values } = history[y];
    if (values.length !== YEAR_WEEKS || !values.every(isArea)) return `a ${y} le faltan semanas`;
    // El total incluye el 31 de diciembre, que no cae en ninguna semana: en 2021 fueron 2.735 ha.
    const rest = total - sum(values);
    if (!(rest >= 0 && rest <= 20_000)) return `en ${y} las semanas suman ${sum(values)} ha y el total del año es ${total}`;
    if (total < 1_000) return `en todo ${y} solo habrían ardido ${total} ha`;
  }
  // El peor año de la serie (2025) ronda las 400.000 ha. Un año mucho peor es posible y se publica;
  // más de tres millones, el 6 % del país, solo puede ser un cambio de unidad.
  const highest = Math.max(sum(weeks), ...years.map((y) => history[y].total));
  if (highest > 3_000_000) return `un año llega a ${highest} ha`;

  if (published) {
    if (year < published.year || (year === published.year && weeks.length < published.weeks.length)) {
      return `llega hasta el ${data.until} y lo publicado, hasta el ${published.until}`;
    }
    // Las cifras se corrigen, casi siempre poco. Una caída grande es una descarga a medias.
    const fell = (before, after) => before - after > Math.max(2_000, before * 0.2);
    if (year === published.year) {
      const before = sum(published.weeks);
      const after = sum(weeks.slice(0, published.weeks.length));
      if (fell(before, after)) return `lo quemado en ${year} hasta el ${published.until} baja de ${before} a ${after} ha`;
    }
    for (const y of years) {
      const before = published.history[y]?.total;
      if (before == null) continue;
      const after = history[y].total;
      if (fell(before, after) || fell(after, before)) return `el total de ${y} cambia de ${before} a ${after} ha`;
    }
  }
  const bytes = Buffer.byteLength(serialize(data));
  if (bytes > MAX_BYTES) return `el fichero pesa ${bytes} bytes, más de ${MAX_BYTES}`;
  return null;
}

/** Un año por línea, para que los cambios se lean bien en git. */
export function serialize(data) {
  const history = Object.entries(data.history)
    .map(([year, value]) => `"${year}":${JSON.stringify(value)}`)
    .join(",\n");
  return `{\n${Object.entries(data)
    .map(([key, value]) => `"${key}":${key === "history" ? `{\n${history}\n}` : JSON.stringify(value)}`)
    .join(",\n")}\n}\n`;
}
