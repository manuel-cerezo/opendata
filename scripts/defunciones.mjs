// Lógica pura de las defunciones semanales (OD-54): de las series de la EDeS, en la API
// del INE, al JSON que sirve la web.
import {
  COMMUNITIES,
  NON_RESIDENT_DEATHS,
  SPAIN_DEATHS,
  parseWeek,
  referenceYears,
  sameWeekIn,
  weekCode,
  weekDates,
  weeksIn,
} from "../src/constants/deaths.ts";
import { periodCode } from "./ine.mjs";

/** La tabla de España y las comunidades, y su operación en la API del INE. */
export const TABLE = 35177;
export const OPERATION = 406;

export const SOURCE = {
  publisher: "Instituto Nacional de Estadística (INE)",
  title: "Estimación del número de defunciones semanales (EDeS)",
  url: "https://www.ine.es/dyngs/INEbase/es/operacion.htm?c=Estadistica_C&cid=1254736177074&menu=ultiDatos&idp=1254735573002",
  terms: "https://www.ine.es/dyngs/AYU/es/index.htm?cid=125",
};

/** Las series que se piden, con España la primera. */
export const SERIES = [SPAIN_DEATHS, ...COMMUNITIES, NON_RESIDENT_DEATHS];

/** «Definitivo» en la API (FK_TipoDato); los demás son estimaciones. */
const DEFINITIVE = 1;

/** Más peso que este no se publica: hoy son unos 45 KB. */
export const MAX_BYTES = 80_000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Día en que el INE actualizó la tabla: «Wed Dec 23 09:00:00 CET 2026» → "2026-12-23". */
export function tableDate(tables, id = TABLE) {
  const text = tables.find((t) => t.Id === id)?.Ultima_Modificacion ?? "";
  const match = text.match(/^\w{3} (\w{3}) (\d{1,2}) [\d:]+ \w+ (\d{4})$/);
  const month = MONTHS.indexOf(match?.[1]);
  if (month < 0) throw new Error(`el INE no dice cuándo actualizó la tabla ${id}: «${text}»`);
  return `${match[3]}-${String(month + 1).padStart(2, "0")}-${match[2].padStart(2, "0")}`;
}

/** Una serie de la API como { semana: { value, definitive } }, tras comprobar que es la que se pidió. */
export function readSeries(raw, { cod, ine }) {
  if (raw?.COD !== cod || !raw.Nombre?.startsWith(`${ine}. Total. Todas las edades. Dato base`)) {
    throw new Error(`la serie ${cod} no es la de «${ine}»: «${raw?.Nombre}»`);
  }
  return new Map(
    (raw.Data ?? []).map((d) => [
      periodCode(d.Anyo, d.FK_Periodo),
      { value: typeof d.Valor === "number" ? d.Valor : null, definitive: d.FK_TipoDato === DEFINITIVE },
    ]),
  );
}

/** Las semanas seguidas desde la primera de `firstYear` hasta `last`. */
export function weeksUntil(firstYear, last) {
  const { year: lastYear, week: lastWeek } = parseWeek(last);
  const weeks = [];
  for (let year = firstYear; year <= lastYear; year++) {
    for (let week = 1; week <= (year === lastYear ? lastWeek : weeksIn(year)); week++) weeks.push(weekCode(year, week));
  }
  return weeks;
}

/**
 * El JSON de la web. `raws` son las respuestas de la API, en el orden de SERIES.
 * La EDeS puede rellenar con 0 las semanas sin publicar: la última es la última en que España
 * tiene dato. Una semana que falte queda como null, nunca como 0.
 */
export function buildDeaths(raws, updated) {
  const series = SERIES.map((ref, i) => readSeries(raws[i], ref));
  const [spain, ...rest] = series;
  const last = [...spain].filter(([, d]) => d.value).map(([week]) => week).sort().at(-1);
  if (!last) throw new Error("la serie de España viene vacía");
  // Lo justo para comparar las últimas 52 semanas, que pueden empezar el año anterior.
  const firstYear = referenceYears(parseWeek(last).year - 1)[0];
  const weeks = weeksUntil(firstYear, last);
  const values = (map) => weeks.map((week) => map.get(week)?.value ?? null);
  return {
    updated,
    source: SOURCE,
    weeks,
    provisionalFrom: weeks.find((week) => !spain.get(week)?.definitive) ?? null,
    spain: weeks.map((week) => spain.get(week)?.value || null),
    communities: Object.fromEntries(COMMUNITIES.map(({ code }, i) => [code, values(rest[i])])),
    nonResident: values(rest.at(-1)),
  };
}

/** Los valores de la misma semana en los años con que se compara, sin los que falten. */
function referenceValues(weeks, values, index) {
  const { year, week } = parseWeek(weeks[index]);
  return referenceYears(year)
    .map((y) => values[weeks.indexOf(sameWeekIn(y, week))])
    .filter((v) => v != null);
}

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/** Las comunidades con menos de estas muertes por semana pueden tener de verdad una con cero. */
const SMALL = 30;

/** Motivo para NO publicar los datos, o null si son completos y razonables. */
export function findProblem(data, published, today = new Date().toISOString().slice(0, 10)) {
  const { updated, weeks, spain, communities, nonResident } = data;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) return `fecha rara: ${updated}`;
  if (updated > today) return `el INE dice que la tabla es del ${updated}, que aún no ha llegado`;
  if (published && updated < published.updated) return `la tabla (${updated}) es anterior a la ya publicada (${published.updated})`;

  const last = weeks.at(-1);
  if (published && last < published.weeks.at(-1)) return `llega hasta ${last} y lo publicado, hasta ${published.weeks.at(-1)}`;
  if (weekDates(last).end >= updated) return `la semana ${last} no había terminado cuando se publicó (${updated})`;

  const codes = Object.keys(communities);
  if (codes.length !== COMMUNITIES.length) return `hay ${codes.length} comunidades y no ${COMMUNITIES.length}`;
  const parts = [...COMMUNITIES.map(({ code, name }) => [name, communities[code]]), ["no residentes", nonResident]];

  for (const [i, week] of weeks.entries()) {
    const total = spain[i];
    // El mínimo desde 2014 ronda las 6.500, y el máximo, las 21.000 de la primavera de 2020.
    if (!Number.isInteger(total) || total < 5000 || total > 25000) return `España trae ${total} defunciones en ${week}`;
    let sum = 0;
    for (const [name, values] of parts) {
      const value = values?.[i];
      if (!Number.isInteger(value) || value < 0) return `${name} trae ${value} defunciones en ${week}`;
      sum += value;
    }
    // Hoy cuadran exactas; se deja margen para el redondeo de las estimaciones.
    if (Math.abs(sum - total) > 10) return `las comunidades suman ${sum} en ${week} y España, ${total}`;
  }

  // Una semana a medio contar se nota por abajo: no se publica como si fuera una bajada. Por arriba
  // no hay límite, salvo el de España: una semana con muchas muertes puede ser verdad.
  for (const [name, values] of [["España", spain], ...parts]) {
    const usual = mean(values);
    if (usual >= SMALL && values.includes(0)) return `${name} trae una semana con cero defunciones`;
    const floor = name === "España" ? 0.8 : usual >= 100 ? 0.5 : 0;
    for (let i = Math.max(0, weeks.length - 5); i < weeks.length; i++) {
      const reference = referenceValues(weeks, values, i);
      if (reference.length && values[i] < mean(reference) * floor) {
        return `${name} trae ${values[i]} defunciones en ${weeks[i]}, muy por debajo de otros años: parece incompleta`;
      }
    }
  }

  // El INE revisa lo publicado, pero poco: un cambio grande es un error.
  if (published) {
    const settled = published.weeks.slice(0, -4);
    for (const [i, week] of settled.entries()) {
      const value = spain[weeks.indexOf(week)];
      if (value != null && Math.abs(value / published.spain[i] - 1) > 0.05) {
        return `España cambia de ${published.spain[i]} a ${value} en ${week}, ya publicada`;
      }
    }
  }
  const bytes = Buffer.byteLength(serialize(data));
  if (bytes > MAX_BYTES) return `el fichero pesa ${bytes} bytes, más de ${MAX_BYTES}`;
  return null;
}

/** Una serie por línea, para que los cambios se lean bien en git. */
export function serialize({ communities, ...data }) {
  const rows = Object.entries({ ...data, communities: null }).map(([key, value]) => {
    if (key !== "communities") return `"${key}":${JSON.stringify(value)}`;
    return `"communities":{\n${Object.keys(communities)
      .sort()
      .map((code) => `"${code}":${JSON.stringify(communities[code])}`)
      .join(",\n")}\n}`;
  });
  return `{\n${rows.join(",\n")}\n}\n`;
}
