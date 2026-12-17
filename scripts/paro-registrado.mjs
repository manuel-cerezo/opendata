// Lógica pura de npm run paro-registrado: el paro registrado de cada mes en cada provincia,
// sumando los municipios del fichero de datos abiertos del SEPE (OD-49).

/** Un CSV por año con todos los meses publicados: «Paro_por_municipios_2026_csv.csv». */
export const BASE = "https://sede.sepe.gob.es/es/portaltrabaja/resources/sede/datos_abiertos/datos";

export const yearUrl = (year) => `${BASE}/Paro_por_municipios_${year}_csv.csv`;

/** Lo que se cita: el conjunto de datos del SEPE en datos.gob.es. */
export const SOURCE = {
  name: "Paro registrado por municipio",
  author: "Servicio Público de Empleo Estatal (SEPE)",
  url: "https://datos.gob.es/es/catalogo/ea0041513-paro-registrado-por-municipio",
};

/** Las 52 provincias, por su código del INE, el mismo que usa el SEPE. */
export const PROVINCE_CODES = Array.from({ length: 52 }, (_, i) => String(i + 1).padStart(2, "0"));

/**
 * El SEPE oculta el dato de los municipios con menos de cinco parados («<5»). Cuentan como 2:
 * con ese valor, en noviembre de 2026 ninguna provincia se aleja más de un 0,7 % del total que
 * publica el propio SEPE por provincias (contarlos como 0 se quedaba hasta un 5 % corto en Teruel o Soria).
 */
export const HIDDEN_AS = 2;

/** Meses que se guardan: los dos últimos años y el mes de hace dos años. Hacen falta 13 para la variación interanual. */
export const KEEP_MONTHS = 25;

/** Por debajo o por encima de esto, el total de España no es verosímil. */
const MIN_SPAIN = 1_000_000;
const MAX_SPAIN = 6_000_000;

/** Lo que puede cambiar el total de España de un mes a otro sin pensar que el fichero viene mal. */
const MAX_MONTHLY_CHANGE = 0.15;

/** Sin acentos ni mayúsculas ni espacios de más: «Código mes » → «codigo mes». */
const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** «202611» → «2026-11». */
function monthOf(code) {
  const match = /^(\d{4})(\d{2})$/.exec(code.trim());
  return match && Number(match[2]) >= 1 && Number(match[2]) <= 12 ? `${match[1]}-${match[2]}` : null;
}

/** «1387» → 1387; «<5» → HIDDEN_AS; lo demás, null. */
export function parseCount(text) {
  const value = (text ?? "").trim();
  if (value === "<5") return HIDDEN_AS;
  return /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * Suma los municipios de un CSV del SEPE (separado por «;», en Latin-1 ya decodificado) por
 * mes y provincia: { "2026-11": { "42": 3008, … }, … }. La primera línea es un título; la
 * cabecera es la primera que tiene «Código mes».
 */
export function parseYear(text) {
  const lines = text.split(/\r?\n/);
  const headerAt = lines.findIndex((line) => normalize(line).startsWith("codigo mes"));
  if (headerAt < 0) throw new Error("El CSV del SEPE no trae la cabecera «Código mes»");
  const header = lines[headerAt].split(";").map(normalize);
  const col = (name) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`El CSV del SEPE no trae la columna «${name}»`);
    return i;
  };
  const MONTH = col("codigo mes");
  const PROVINCE = col("codigo provincia");
  const TOTAL = col("total paro registrado");

  const months = {};
  for (const line of lines.slice(headerAt + 1)) {
    if (!line.trim()) continue;
    const cells = line.split(";");
    const month = monthOf(cells[MONTH] ?? "");
    const province = (cells[PROVINCE] ?? "").trim().padStart(2, "0");
    const count = parseCount(cells[TOTAL]);
    if (!month || !PROVINCE_CODES.includes(province) || count === null) continue;
    const byProvince = (months[month] ??= {});
    byProvince[province] = (byProvince[province] ?? 0) + count;
  }
  return months;
}

/**
 * Junta los meses de varios años (y los de la versión anterior del fichero), se queda con los
 * KEEP_MONTHS últimos y los pone en series: una por provincia y otra para España, que es la
 * suma de las 52 (como el total nacional del SEPE, con Ceuta y Melilla).
 */
export function buildSeries(parts, updated) {
  const all = Object.assign({}, ...parts);
  const months = Object.keys(all)
    .filter((month) => PROVINCE_CODES.every((code) => Number.isFinite(all[month][code])))
    .sort()
    .slice(-KEEP_MONTHS);
  const provinces = Object.fromEntries(PROVINCE_CODES.map((code) => [code, months.map((month) => all[month][code])]));
  const spain = months.map((_, i) => PROVINCE_CODES.reduce((sum, code) => sum + provinces[code][i], 0));
  return { source: SOURCE, updated, months, spain, provinces };
}

/** Los meses de una versión anterior del fichero, como los da parseYear, para no perderlos. */
export function monthsOf(series) {
  if (!series?.months) return {};
  return Object.fromEntries(
    series.months.map((month, i) => [month, Object.fromEntries(PROVINCE_CODES.map((code) => [code, series.provinces[code]?.[i]]))]),
  );
}

/** Por qué no se debe publicar esta versión, o null si todo cuadra. */
export function findProblem(series, previous) {
  const { months, spain } = series;
  if (months.length < 13) return `solo trae ${months.length} meses completos, y hacen falta 13 para la variación interanual`;
  const last = months.at(-1);
  const total = spain.at(-1);
  if (total < MIN_SPAIN || total > MAX_SPAIN) return `el total de España de ${last} (${total}) no es verosímil`;
  const before = spain.at(-2);
  if (Math.abs(total / before - 1) > MAX_MONTHLY_CHANGE) return `el total de España cambia demasiado de un mes a otro (${before} → ${total})`;
  const lastBefore = previous?.months?.at(-1);
  if (lastBefore && last < lastBefore) return `trae hasta ${last}, y ya se había publicado ${lastBefore}`;
  return null;
}

/** El año del CSV más reciente que puede existir en una fecha: el de enero se publica en febrero. */
export function latestYear(today) {
  const [year, month] = today.split("-").map(Number);
  return month === 1 ? year - 1 : year;
}

/** JSON con una provincia por línea: los diffs de cada mes se leen bien. */
export function serialize(series) {
  const head = JSON.stringify({ source: series.source, updated: series.updated, months: series.months, spain: series.spain });
  const rows = PROVINCE_CODES.map((code) => `  ${JSON.stringify(code)}: ${JSON.stringify(series.provinces[code])}`);
  return `${head.slice(0, -1)},\n "provinces": {\n${rows.join(",\n")}\n }\n}\n`;
}
