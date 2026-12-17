// Uso: npm run ceuta-melilla (Node 22). Si la página falla o no cuadra, conserva la última lectura buena.
import { readFile, writeFile, rename } from "node:fs/promises";
import { PAGE, decode, readPage, buildSnapshot, findProblem, serialize } from "./ceuta-melilla.mjs";

const OUTPUT = new URL("../public/data/ceuta-melilla.json", import.meta.url);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText ? JSON.parse(previousText) : null;

async function main() {
  const response = await fetch(PAGE, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${PAGE}: HTTP ${response.status}`);
  const snapshot = buildSnapshot(readPage(decode(new Uint8Array(await response.arrayBuffer()))));
  const problem = findProblem(snapshot, previous);
  if (problem) throw new Error(`No se publican los embalses de Ceuta y Melilla: ${problem}`);
  const text = serialize(snapshot);
  if (text === previousText) return console.log(`Sin cambios: lectura de ${snapshot.updated}.`);
  const temp = new URL("../public/data/ceuta-melilla.json.tmp", import.meta.url);
  await writeFile(temp, text);
  await rename(temp, OUTPUT);
  const list = snapshot.reservoirs.map((r) => `${r.name} ${r.percent.toLocaleString("es-ES")} %`).join(", ");
  console.log(`Ceuta y Melilla, ${snapshot.updated}: ${list}.`);
}

try { await main(); }
catch (error) {
  if (!previous) throw error;
  // The SAIH is down, the page changed or the reading doesn't add up: publish nothing.
  console.warn(`::warning::${error.message}. Se conserva la lectura del ${previous.updated}.`);
}
