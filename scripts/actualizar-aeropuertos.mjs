// Descarga de Eurostat (avia_paoa, CC BY 4.0) los pasajeros de cada aeropuerto español y
// escribe public/data/aeropuertos.json. Uso: npm run aeropuertos (Node 22, sin dependencias).
// Si Eurostat falla o trae datos raros, conserva el fichero anterior.
import { readFile, rename, writeFile } from "node:fs/promises";
import { apiUrl, buildSnapshot, findProblem, firstMonth, mergeResponses, parseResponse, pickMonth, serialize, shiftMonth } from "./aeropuertos.mjs";

const OUTPUT = new URL("../public/data/aeropuertos.json", import.meta.url);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Eurostat responde 413 (o un aviso de respuesta asíncrona) si se pide demasiado de golpe. */
class TooLarge extends Error {}

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
      if (res.status === 413) throw new TooLarge("413");
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error?.[0]?.label ?? `HTTP ${res.status}`);
      if (!body?.value) throw new TooLarge("respuesta asíncrona");
      return body;
    } catch (error) {
      if (error instanceof TooLarge || attempt === 3) throw error;
      await wait(5000 * attempt);
    }
  }
}

// La fecha de hoy en España.
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
const since = firstMonth(today);

async function download() {
  try {
    return parseResponse(await getJson(apiUrl({ sinceTimePeriod: since })));
  } catch (error) {
    if (!(error instanceof TooLarge)) throw error;
    // Mes a mes, como pide Eurostat para los conjuntos grandes.
    console.log(`Eurostat no da todo de golpe (${error.message}): se pide mes a mes.`);
    const parts = [];
    for (let month = since; month <= today.slice(0, 7); month = shiftMonth(month, -1)) {
      parts.push(parseResponse(await getJson(apiUrl({ time: month }))));
      // Sin prisa: es un servicio público.
      await wait(500);
    }
    return mergeResponses(parts);
  }
}

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText ? JSON.parse(previousText) : null;

async function main() {
  const series = await download();
  const month = pickMonth(series.values);
  if (!month) throw new Error("No se publican los aeropuertos: no hay ningún mes completo");
  const { snapshot, unknown } = buildSnapshot(series, month);
  for (const code of unknown) {
    console.warn(`::warning::${code} (${series.labels[code]}) no está en la lista de aeropuertos de scripts/aeropuertos.mjs: sale en la tabla, pero no en el mapa.`);
  }
  const problem = findProblem(snapshot, previous);
  if (problem) throw new Error(`No se publican los aeropuertos: ${problem}`);

  // Eurostat actualiza el conjunto por otros países: si solo cambia la fecha, no hace falta otro commit.
  const text = serialize(snapshot);
  if (previous && serialize({ ...snapshot, updated: previous.updated }) === previousText) {
    return console.log(`Sin cambios: el último mes completo sigue siendo ${snapshot.month}.`);
  }
  const temp = new URL("../public/data/aeropuertos.json.tmp", import.meta.url);
  await writeFile(temp, text);
  await rename(temp, OUTPUT);
  const { total, airports } = snapshot;
  console.log(
    `Aeropuertos, ${snapshot.month}: ${airports.length} aeropuertos, ${total.passengers} pasajeros ` +
      `(${total.change > 0 ? "+" : ""}${total.change} % frente a ${snapshot.previousMonth}). Eurostat, ${snapshot.updated}.`,
  );
}

try {
  await main();
} catch (error) {
  if (!previous) throw error;
  console.warn(`::warning::${error.message}. Se conserva el fichero anterior completo.`);
}
