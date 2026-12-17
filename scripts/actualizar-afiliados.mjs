// Descarga de la Seguridad Social la tabla de afiliados medios por provincia y escribe los de
// cada provincia y los de España, mes a mes: public/data/afiliados.json.
// Uso: npm run afiliados (Node 22, sin dependencias).
// Si la Seguridad Social falla o trae datos raros, conserva el fichero anterior.
import { readFile, rename, writeFile } from "node:fs/promises";
import { get } from "node:https";
import { PX_URL, buildSeries, findProblem, parsePx, readAffiliates, serialize } from "./afiliados.mjs";

const FILE = new URL("../public/data/afiliados.json", import.meta.url);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Descarga una URL con node:https y no con fetch: el servidor de la Seguridad Social tarda a
 * veces más de 10 s en aceptar la conexión, el límite fijo de fetch (UND_ERR_CONNECT_TIMEOUT).
 */
function download(url, timeout) {
  return new Promise((resolve, reject) => {
    // Sin el agente global, que desde Node 19 corta a los 5 s los sockets que no hablan.
    const req = get(url, { agent: false, timeout }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error(`sin respuesta en ${timeout / 1000} s`)));
    req.on("error", reject);
  });
}

/** La tabla PC-Axis, decodificada, y la fecha en que la cambió la Seguridad Social. */
async function getTable() {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await download(PX_URL, 120_000);
      if (res.status !== 200) throw new Error(`HTTP ${res.status} en ${PX_URL}`);
      const modified = res.headers["last-modified"];
      // CHARSET="ANSI": viene en Latin-1 (Windows-1252).
      const text = new TextDecoder("windows-1252").decode(res.body);
      return { text, updated: (modified ? new Date(modified) : new Date()).toISOString().slice(0, 10) };
    } catch (error) {
      const message = error.code ? `${error.message} (${error.code})` : error.message;
      console.warn(`Intento ${attempt} fallido: ${message}`);
      if (attempt === 3) throw new Error(message, { cause: error });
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

const previous = await readJson(FILE);

async function main() {
  const { text, updated } = await getTable();
  const series = buildSeries(readAffiliates(parsePx(text)), updated);
  const problem = findProblem(series, previous);
  if (problem) throw new Error(`No se publican los afiliados: ${problem}`);
  // Sin cambios en las cifras, no se toca el fichero: la Seguridad Social cambia la fecha de su
  // tabla aunque no traiga un mes nuevo, y no hace falta un despliegue por eso.
  if (previous && JSON.stringify({ ...previous, updated }) === JSON.stringify(series)) {
    console.log(`Los afiliados no han cambiado: siguen hasta ${series.months.at(-1)}.`);
    return;
  }
  await save(FILE, serialize(series));
  console.log(`Afiliados de ${series.months.at(-1)}: ${series.spain.at(-1)} en España (tabla del ${updated}).`);
}

try {
  await main();
} catch (error) {
  if (!previous) throw error;
  console.warn(`::warning::${error.message}. Se conserva el fichero anterior.`);
}
