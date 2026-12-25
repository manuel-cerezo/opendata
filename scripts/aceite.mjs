// Lógica pura del precio del aceite de oliva en origen (OD-64): de los registros de la API
// agroalimentaria de la Comisión Europea al JSON que sirve la web.
import { OIL_GRADES, OIL_MARKETS, OIL_START, addDays } from "../src/constants/oliveOil.ts";

export const NATIONAL = "Average national price";
/** La unidad de la fuente, que el fichero conserva; la web la pasa a euros por kilo. */
export const UNIT = "€/100kg";

export const SOURCE = {
  publisher: "Comisión Europea",
  title: "Olive oil prices (Agri-food Data Portal)",
  url: "https://agridata.ec.europa.eu/extensions/DashboardOliveOil/OliveOilPrices.html",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  terms: "https://commission.europa.eu/legal-notice_es",
};

/** De cada mercado, su último precio si es de estas semanas; más atrás, ya no dice nada de hoy. */
export const MARKET_WEEKS = 13;

/** Más peso que este no se publica: hoy son unos 40 KB y crece unos 2 KB al año. */
export const MAX_BYTES = 60_000;

/** «14/12/2026» → "2026-12-14". */
function isoDate(text) {
  const [, day, month, year] = String(text).match(/^(\d{2})\/(\d{2})\/(\d{4})$/) ?? [];
  if (!day) throw new Error(`fecha rara: «${text}»`);
  return `${year}-${month}-${day}`;
}

/** «€1,234.50» → 1234.5. */
export function parsePrice(text) {
  if (!/^€\d{1,3}(,\d{3})*\.\d{2}$/.test(text)) throw new Error(`precio raro: «${text}»`);
  return Number(text.slice(1).replaceAll(",", ""));
}

/** Un registro de la API, tras comprobar que es lo que se pidió; null si es otra categoría. */
export function readRecord(raw) {
  const grade = OIL_GRADES.find((g) => g.product === raw.product)?.key;
  if (!grade) return null;
  if (raw.memberStateCode !== "ES") throw new Error(`registro de otro país: ${raw.memberStateCode}`);
  if (raw.unit !== UNIT) throw new Error(`la unidad es «${raw.unit}» y no «${UNIT}»`);
  const week = isoDate(raw.beginDate);
  if (new Date(`${week}T00:00:00Z`).getUTCDay() !== 1 || isoDate(raw.endDate) !== addDays(week, 6)) {
    throw new Error(`la semana del ${raw.beginDate} al ${raw.endDate} no va de lunes a domingo`);
  }
  const market = raw.market === NATIONAL ? NATIONAL : raw.market.match(/\((ES\d{3})\)$/)?.[1];
  if (!market) throw new Error(`mercado desconocido: «${raw.market}»`);
  return { grade, week, market, price: parsePrice(raw.price) };
}

/**
 * Los registros como { mercado|categoría: Map(semana → precio) }. La semana que cae entre dos
 * campañas (la del 1 de octubre) viene dos veces, una en cada una, con el mismo precio: cuenta una.
 */
function bySeries(raws) {
  const series = new Map();
  for (const raw of raws) {
    const record = readRecord(raw);
    if (!record) continue;
    const { grade, week, market, price } = record;
    const key = `${market}|${grade}`;
    if (!series.has(key)) series.set(key, new Map());
    const known = series.get(key).get(week);
    if (known != null && known !== price) {
      throw new Error(`${market} trae dos precios de ${grade} en la semana del ${week}: ${known} y ${price}`);
    }
    series.get(key).set(week, price);
  }
  return series;
}

/**
 * El JSON de la web: la media nacional de cada semana, tal como la comunica España, y el último
 * precio de cada mercado. Una semana que falte queda como null: ni cero ni rellena.
 */
export function buildOil(national, local) {
  const spain = bySeries(national);
  const values = OIL_GRADES.map(({ key }) => spain.get(`${NATIONAL}|${key}`) ?? new Map());
  const last = values.flatMap((map) => [...map.keys()]).sort().at(-1);
  if (!last || last < OIL_START) throw new Error("la media nacional viene vacía");
  const weeks = [];
  for (let week = OIL_START; week <= last; week = addDays(week, 7)) weeks.push(week);

  const markets = bySeries(local);
  const since = addDays(last, -7 * (MARKET_WEEKS - 1));
  const latest = (map) => {
    const week = [...(map?.keys() ?? [])].filter((w) => w >= since && w <= last).sort().at(-1);
    return week ? { week, price: map.get(week) } : null;
  };
  return {
    source: SOURCE,
    unit: "€/100 kg",
    weeks,
    spain: Object.fromEntries(OIL_GRADES.map(({ key }, i) => [key, weeks.map((week) => values[i].get(week) ?? null)])),
    markets: Object.fromEntries(
      OIL_MARKETS.map(({ code }) => [
        code,
        Object.fromEntries(OIL_GRADES.map(({ key }) => [key, latest(markets.get(`${code}|${key}`))])),
      ]),
    ),
  };
}

/** Los precios ya publicados que la fuente ha cambiado, con su cambio (0,1 es un 10 %). */
export function revisions(data, published) {
  return OIL_GRADES.flatMap(({ key, name }) =>
    published.weeks.flatMap((week, i) => {
      const before = published.spain[key][i];
      const after = data.spain[key][data.weeks.indexOf(week)] ?? null;
      if (before == null || before === after) return [];
      return [{ name, week, before, after, change: after == null ? null : after / before - 1 }];
    }),
  );
}

const missing = (values) => values.filter((v) => v == null).length;

/** Motivo para NO publicar los datos, o null si son completos y razonables. */
export function findProblem(data, published, today = new Date().toISOString().slice(0, 10)) {
  const { weeks, spain, markets } = data;
  const last = weeks.at(-1);
  if (addDays(last, 6) >= today) return `la semana del ${last} aún no ha terminado`;
  if (published && last < published.weeks.at(-1)) {
    return `llega hasta la semana del ${last} y lo publicado, hasta la del ${published.weeks.at(-1)}`;
  }

  for (const { key, name } of OIL_GRADES) {
    const values = spain[key];
    if (values.at(-1) == null) return `falta el precio de ${name} en la última semana (${last})`;
    if (values[0] == null) return `la serie de ${name} no empieza en ${weeks[0]}`;
    // Desde 2004 faltan cuatro semanas sueltas. Si de pronto faltan más, la descarga vino a medias.
    const allowed = published ? missing(published.spain[key]) + 2 : 8;
    if (missing(values) > allowed) return `a ${name} le faltan ${missing(values)} semanas`;
    let previous = null;
    for (const [i, price] of values.entries()) {
      if (price == null) continue;
      // Desde 2004 ha ido de 152 a 903 euros por 100 kg.
      if (!(price >= 80 && price <= 2000)) return `${name} trae ${price} ${UNIT} en la semana del ${weeks[i]}`;
      // El mayor salto de una semana a otra ha sido del 14 %.
      if (previous != null && Math.abs(price / previous - 1) > 0.3) {
        return `${name} pasa de ${previous} a ${price} ${UNIT} en la semana del ${weeks[i]}`;
      }
      previous = price;
    }
    // La media tiene que caer entre los mercados de la misma semana, con algo de margen: como mucho
    // se ha salido un 4 %. Así se nota si cambian las categorías o la unidad.
    const local = Object.values(markets).flatMap((m) => (m[key]?.week === last ? [m[key].price] : []));
    if (local.length < 3) return `solo ${local.length} mercados dan el precio de ${name} en la última semana (${last})`;
    const average = values.at(-1);
    if (average < Math.min(...local) * 0.9 || average > Math.max(...local) * 1.1) {
      return `la media de ${name} (${average}) no cuadra con los mercados, de ${Math.min(...local)} a ${Math.max(...local)}`;
    }
  }

  if (published) {
    const revised = revisions(data, published);
    const gone = revised.find((r) => r.after == null);
    if (gone) return `desaparece el precio de ${gone.name} de la semana del ${gone.week}, ya publicado`;
    const big = revised.find((r) => Math.abs(r.change) > 0.15);
    if (big) return `${big.name} cambia de ${big.before} a ${big.after} en la semana del ${big.week}, ya publicada`;
    if (revised.length > published.weeks.length * OIL_GRADES.length * 0.1) return `cambian ${revised.length} precios ya publicados`;
  }
  const bytes = Buffer.byteLength(serialize(data));
  if (bytes > MAX_BYTES) return `el fichero pesa ${bytes} bytes, más de ${MAX_BYTES}`;
  return null;
}

/** Una serie o un mercado por línea, para que los cambios se lean bien en git. */
export function serialize(data) {
  const lines = (object) =>
    `{\n${Object.entries(object)
      .map(([key, value]) => `${JSON.stringify(key)}:${JSON.stringify(value)}`)
      .join(",\n")}\n}`;
  return `{\n${Object.entries(data)
    .map(([key, value]) => `"${key}":${key === "spain" || key === "markets" ? lines(value) : JSON.stringify(value)}`)
    .join(",\n")}\n}\n`;
}
