// Descarga del SEPE el paro registrado de cada municipio y escribe el de cada provincia y
// el de España, mes a mes: public/data/paro-registrado.json.
// Uso: npm run paro-registrado (Node 22, sin dependencias). Lee los CSV de los dos últimos
// años y conserva los meses anteriores que ya tenía el fichero; para empezar más atrás:
// npm run paro-registrado -- --desde 2024.
// Si el SEPE falla o trae datos raros, conserva el fichero anterior.
import { readFile, rename, writeFile } from "node:fs/promises";
import { buildSeries, findProblem, latestYear, monthsOf, parseYear, serialize, yearUrl } from "./paro-registrado.mjs";

const FILE = new URL("../public/data/paro-registrado.json", import.meta.url);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** El CSV de un año, o null si el SEPE aún no lo ha publicado (404). */
async function getYear(year) {
  const url = yearUrl(year);
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
      const updated = res.headers.get("last-modified");
      // Viene en Latin-1, aunque la cabecera diga UTF-8.
      const text = new TextDecoder("latin1").decode(await res.arrayBuffer());
      return { year, text, updated: updated ? new Date(updated).toISOString().slice(0, 10) : null };
    } catch (error) {
      // «fetch failed» no dice nada: la causa (ETIMEDOUT, ECONNRESET…) va en `cause`.
      const cause = error.cause ? ` (${error.cause.code ?? error.cause.message})` : "";
      console.warn(`Intento ${attempt} fallido: ${error.message}${cause} en ${url}`);
      if (attempt === 3) throw new Error(`${error.message}${cause}`, { cause: error });
      await wait(10_000 * attempt);
    }
  }
}

async function readJson(url) {
  const text = await readFile(url, "utf8").catch(() => null);
  return text ? JSON.parse(text) : null;
}

async function save(url, text) {
  const temp = new URL(`${url.href}.tmp`);
  await writeFile(temp, text);
  await rename(temp, url);
}

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

const previous = await readJson(FILE);

async function main() {
  let last = latestYear(new Date().toISOString().slice(0, 10));
  let newest = await getYear(last);
  // En enero (o si el SEPE se retrasa) el CSV del año aún no existe.
  if (!newest) newest = await getYear(--last);
  if (!newest) throw new Error(`El SEPE no tiene el CSV de ${last} ni el de ${last + 1}`);
  const first = Math.min(Number(arg("--desde") ?? last - 1), last - 1);
  const years = [];
  for (let year = first; year < last; year++) {
    await wait(1000); // Sin prisa: es un servicio público.
    const csv = await getYear(year);
    if (!csv) throw new Error(`El SEPE no tiene el CSV de ${year}`);
    years.push(parseYear(csv.text));
  }
  years.push(parseYear(newest.text));

  const series = buildSeries([monthsOf(previous), ...years], newest.updated);
  const problem = findProblem(series, previous);
  if (problem) throw new Error(`No se publica el paro registrado: ${problem}`);
  await save(FILE, serialize(series));
  const total = series.spain.at(-1);
  console.log(`Paro registrado de ${series.months.at(-1)}: ${total} en España (CSV del SEPE del ${newest.updated}).`);
}

try {
  await main();
} catch (error) {
  if (!previous) throw error;
  console.warn(`::warning::${error.message}. Se conserva el fichero anterior.`);
}
