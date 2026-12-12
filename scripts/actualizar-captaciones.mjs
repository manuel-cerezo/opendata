// Uso: npm run captaciones (Node 22). Si la fuente falla o trae datos raros, conserva el fichero anterior.
import { readFile, writeFile, rename } from "node:fs/promises";
import { PACKAGE_API, KINDS, pickResources, updatedMonth, readKind, buildSnapshot, findProblem, serialize } from "./captaciones.mjs";

const OUTPUT = new URL("../public/data/captaciones-tenerife.json", import.meta.url);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText ? JSON.parse(previousText) : null;

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

async function main() {
  const pkg = await (await download(PACKAGE_API)).json();
  const resources = pickResources(pkg);
  const kinds = {};
  for (const kind of Object.keys(KINDS)) {
    const text = await (await download(resources[kind].csv)).text();
    const dictionary = await (await download(resources[kind].dictionary)).json();
    kinds[kind] = readKind(kind, text, dictionary);
  }
  const snapshot = buildSnapshot(kinds, { updated: updatedMonth(pkg), resources });
  const problem = findProblem(kinds, snapshot, previous);
  if (problem) throw new Error(`No se publican las captaciones de Tenerife: ${problem}`);
  const text = serialize(snapshot);
  if (text === previousText) return console.log(`Sin cambios: inventario de ${snapshot.updated}.`);
  const temp = new URL("../public/data/captaciones-tenerife.json.tmp", import.meta.url);
  await writeFile(temp, text);
  await rename(temp, OUTPUT);
  const last = (kind) => snapshot.totals[kind].at(-1);
  console.log(
    `Tenerife: inventario de ${snapshot.updated}; ${last("galerias").year}: galerías ${Math.round(last("galerias").flow)} l/s, ` +
      `pozos ${Math.round(last("pozos").flow)} l/s; ${snapshot.counts.manantiales} manantiales.`,
  );
}

try { await main(); }
catch (error) {
  if (!previous) throw error;
  console.warn(`::warning::${error.message}. Se conserva el fichero anterior completo.`);
}
