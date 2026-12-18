// Descarga de AEMET OpenData la temperatura de la última semana en cada capital de provincia
// y en las islas, y escribe public/data/temperatura.json con lo normal de esas fechas
// (normales 1991-2020). Uso: AEMET_API_KEY=... npm run temperatura   (Node 22, sin dependencias)
//
// La clave es gratuita (https://opendata.aemet.es/centrodedescargas/altaUsuario). En GitHub
// Actions está en el secreto AEMET_API_KEY.
import { readFile, writeFile } from "node:fs/promises";
import { addDays, buildTemperature, findProblem, lastDay, normalsIdOf, parseNumber, PLACES, serialize } from "./temperatura.mjs";

const API = "https://opendata.aemet.es/opendata/api";
const OUTPUT = new URL("../public/data/temperatura.json", import.meta.url);
/** AEMET publica los diarios con unos días de retraso: se piden los últimos 14. */
const LOOKBACK = 14;

const KEY = process.env.AEMET_API_KEY?.trim();
if (!KEY) throw new Error("Falta la clave de AEMET OpenData en AEMET_API_KEY.");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * AEMET contesta con la dirección de los datos, que se descargan aparte y vienen en ISO-8859-15.
 * Si pasa del límite de peticiones (429), se espera y se vuelve a pedir.
 * @returns los datos, o null si no hay ninguno para esa petición (404)
 */
async function aemet(path) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}/${path}`, { headers: { api_key: KEY }, signal: AbortSignal.timeout(60_000) });
    const meta = await res.json().catch(() => ({}));
    const status = meta.estado ?? res.status;
    if (status === 404) return null;
    if ((status === 429 || status >= 500) && attempt < 5) {
      await sleep(attempt * 15_000);
      continue;
    }
    if (status !== 200 || !meta.datos) throw new Error(`AEMET ${path}: ${status} ${meta.descripcion ?? ""}`.trim());
    const data = await fetch(meta.datos, { signal: AbortSignal.timeout(120_000) });
    if (!data.ok) throw new Error(`AEMET ${path}: datos HTTP ${data.status}`);
    return JSON.parse(new TextDecoder("iso-8859-15").decode(await data.arrayBuffer()));
  }
}

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText && JSON.parse(previousText);

// Las normales no cambian: se guardan en el propio fichero y solo se piden las que falten.
const normals = {};
for (const id of new Set(PLACES.map(normalsIdOf))) {
  const known = previous?.normals?.[id];
  if (known) {
    normals[id] = known;
    continue;
  }
  await sleep(1_000);
  const rows = (await aemet(`valores/climatologicos/normales/estacion/${id}`)) ?? [];
  const months = rows.filter((r) => /^\d+$/.test(r.mes) && Number(r.mes) <= 12).sort((a, b) => a.mes - b.mes);
  const values = months.map((r) => parseNumber(r.tm_mes_md));
  if (values.length !== 12 || values.some((v) => v === null)) throw new Error(`AEMET no tiene las normales de la estación ${id}`);
  normals[id] = values;
  console.log(`Normales de ${id}: ${values.join(" ")}`);
}

const today = new Date().toISOString().slice(0, 10);
const from = addDays(today, -LOOKBACK);
const daily = await aemet(
  `valores/climatologicos/diarios/datos/fechaini/${from}T00:00:00UTC/fechafin/${today}T23:59:59UTC/todasestaciones`,
);
if (!daily) throw new Error(`AEMET no tiene datos diarios desde el ${from}`);
const ids = PLACES.map((p) => p.id);
const rows = daily
  .filter((r) => ids.includes(r.indicativo))
  .map((r) => ({ id: r.indicativo, date: r.fecha, temp: parseNumber(r.tmed) }));

const to = lastDay(rows, ids);
if (!to) throw new Error(`No hay ningún día con datos en casi todas las estaciones desde el ${from}.`);

const snapshot = buildTemperature(PLACES, normals, rows, to);
const problem = findProblem(snapshot, previous, today);
if (problem) throw new Error(`No se publica la temperatura del ${snapshot.from} al ${to}: ${problem}.`);

const missing = snapshot.places.filter((p) => p.temp === null).map((p) => p.name);
if (missing.length) console.log(`::warning::Sin dato de temperatura esta semana: ${missing.join(", ")}.`);

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: la última semana sigue siendo del ${snapshot.from} al ${to}.`);
} else {
  await writeFile(OUTPUT, text);
  console.log(`Temperatura del ${snapshot.from} al ${to}: ${snapshot.places.length - missing.length} de ${snapshot.places.length} lugares.`);
}
