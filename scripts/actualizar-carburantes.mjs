// Descarga del Ministerio para la Transición Ecológica los precios de todas las gasolineras
// y escribe el precio medio de la gasolina 95 y del gasóleo A por provincia:
//   public/data/carburantes.json             las medias de hoy
//   public/data/carburantes-gasolineras.json las gasolineras más baratas de cada provincia
//   public/data/carburantes-historico.json   una media por día
// Uso: npm run carburantes (Node 22, sin dependencias). Rellena también los días que falten
// de la última semana; para rellenar más atrás: npm run carburantes -- --desde 2025-12-17.
// Si el Ministerio falla o trae datos raros, conserva los ficheros anteriores. El histórico se
// rellena aunque fallen los precios de hoy: son servicios distintos del Ministerio.
import { readFile, rename, writeFile } from "node:fs/promises";
import {
  findProblem,
  historyUrl,
  madridDate,
  mergeHistory,
  missingDates,
  serializeCheapest,
  serializeHistory,
  serializeSnapshot,
  shiftDate,
  snapshotOf,
  summarize,
  todayUrl,
} from "./carburantes.mjs";

const file = (name) => new URL(`../public/data/${name}`, import.meta.url);
const SNAPSHOT = file("carburantes.json");
const CHEAPEST = file("carburantes-gasolineras.json");
const HISTORY = file("carburantes-historico.json");

/** Días hacia atrás que se rellenan solos si faltan (un fallo de la acción, un fin de semana sin datos…). */
const REFILL_DAYS = 7;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
      return await res.json();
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

const previous = await readJson(SNAPSHOT);
const history = await readJson(HISTORY);

async function main() {
  let today = null;
  let todayError = null;
  try {
    today = summarize(await getJson(todayUrl()));
    const problem = findProblem(today, previous);
    if (problem) throw new Error(`No se publican los carburantes: ${problem}`);
  } catch (error) {
    today = null;
    todayError = error;
  }

  // El histórico del Ministerio solo tiene días ya cerrados: hasta ayer.
  const todayDate = today?.date ?? madridDate();
  const since = arg("--desde") ?? shiftDate(todayDate, -REFILL_DAYS);
  const pending = missingDates(history, since, shiftDate(todayDate, -1));
  const past = [];
  for (const date of pending) {
    try {
      const day = summarize(await getJson(historyUrl(date)));
      const dayProblem = day.date === date ? findProblem(day, null) : `trae el ${day.date}`;
      if (dayProblem) console.warn(`::warning::El histórico del ${date} no se guarda: ${dayProblem}.`);
      else past.push(day);
      console.log(`Histórico del ${date}: ${dayProblem ? "descartado" : "guardado"}.`);
    } catch (error) {
      console.warn(`::warning::El histórico del ${date} no se ha podido descargar: ${error.message}.`);
    }
    // Sin prisa: es un servicio público.
    await wait(1000);
  }

  const merged = mergeHistory(history, today ? [...past, today] : past);
  if (today || past.length) await save(HISTORY, serializeHistory(merged));
  if (past.length) console.log(`${past.length} días añadidos al histórico.`);
  if (todayError) {
    if (!previous) throw todayError;
    console.warn(`::warning::${todayError.message}. Se conservan los precios anteriores (del ${previous.date}).`);
    return;
  }

  await save(CHEAPEST, serializeCheapest(today));
  await save(SNAPSHOT, serializeSnapshot(snapshotOf(today, merged)));
  const { g95, goa, g95Stations, goaStations } = today.spain;
  console.log(
    `Carburantes, ${today.date} ${today.time}: gasolina 95 a ${g95} €/l (${g95Stations} gasolineras), ` +
      `gasóleo A a ${goa} €/l (${goaStations}).`,
  );
}

try {
  await main();
} catch (error) {
  if (!previous) throw error;
  console.warn(`::warning::${error.message}. Se conservan los ficheros anteriores.`);
}
