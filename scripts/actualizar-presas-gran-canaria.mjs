// Uso: npm run presas-gran-canaria (Node 22). Si el Excel falla o no cuadra, conserva el último mes bueno.
import { readFile, writeFile, rename } from "node:fs/promises";
import { PAGE, discoverWorkbook, readWorkbook, buildSnapshot, findProblem, serialize } from "./presas-gran-canaria.mjs";

const OUTPUT = new URL("../public/data/presas-gran-canaria.json", import.meta.url);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText ? JSON.parse(previousText) : null;

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

async function main() {
  const workbook = discoverWorkbook(await (await download(PAGE)).text());
  const bytes = new Uint8Array(await (await download(workbook.url)).arrayBuffer());
  const snapshot = buildSnapshot(readWorkbook(bytes), workbook);
  const problem = findProblem(snapshot, previous);
  if (problem) throw new Error(`No se publican las presas de Gran Canaria: ${problem}`);
  const text = serialize(snapshot);
  if (text === previousText) return console.log(`Sin cambios: presas de Gran Canaria a fin de ${snapshot.month}.`);
  const temp = new URL("../public/data/presas-gran-canaria.json.tmp", import.meta.url);
  await writeFile(temp, text);
  await rename(temp, OUTPUT);
  const last = snapshot.months.at(-1);
  console.log(`Gran Canaria, fin de ${snapshot.month}: ${(last.volume / 1e6).toFixed(2)} hm³, ${last.percent} %.`);
}

try { await main(); }
catch (error) {
  if (!previous) throw error;
  // The Consejo is down, the sheet changed or the month doesn't add up: publish nothing.
  console.warn(`::warning::${error.message}. Se conserva el mes de ${previous.month}.`);
}
