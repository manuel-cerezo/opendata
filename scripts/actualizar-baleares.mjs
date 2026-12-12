// Uso: npm run baleares (Node 22). Conserva el último dato completo si la fuente aún no publica.
import { readFile, writeFile, rename } from "node:fs/promises";
import { RESERVES_PAGE, DROUGHT_PAGE, DROUGHT_NEWS, SOURCE, discoverOds, readOds, buildReserves, readDrought, latestDrought, findProblem, serialize } from "./baleares.mjs";

const OUTPUT = new URL("../public/data/baleares.json", import.meta.url);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText ? JSON.parse(previousText) : null;

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response;
}

async function main() {
  const url = discoverOds(await (await download(RESERVES_PAGE)).text());
  const response = await download(url);
  const filename = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "";
  const reserves = buildReserves(readOds(new Uint8Array(await response.arrayBuffer())), filename, url);
  const candidates = [];
  for (const source of [DROUGHT_PAGE, DROUGHT_NEWS]) {
    try { candidates.push(readDrought(await (await download(source)).text(), source)); }
    catch (error) { console.warn(`Aviso: ${error.message}`); }
  }
  const snapshot = {
    source: SOURCE,
    license: "CC BY-SA",
    licenseUrl: "https://www.caib.es/webgoib/av%C3%ADs-legal",
    reserves,
    drought: latestDrought(candidates, previous?.drought),
  };
  const problem = findProblem(snapshot, previous);
  if (problem) throw new Error(`No se publican las reservas de Baleares: ${problem}`);
  const text = serialize(snapshot);
  if (text === previousText) console.log(`Sin cambios: reservas de ${reserves.month}; sequía de ${snapshot.drought.month}.`);
  else {
    const temp = new URL("../public/data/baleares.json.tmp", import.meta.url);
    await writeFile(temp, text);
    await rename(temp, OUTPUT);
    console.log(`Baleares: reservas de ${reserves.month}, ${reserves.islands.length} islas; sequía de ${snapshot.drought.month}.`);
  }
  const expected = new Date();
  expected.setUTCDate(1);
  expected.setUTCMonth(expected.getUTCMonth() - 1);
  if (reserves.month < expected.toISOString().slice(0, 7)) {
    console.warn(`::warning::El ODS aún es de ${reserves.month}; se conserva ese mes, sin adelantar ni completar cifras.`);
  }
}

try { await main(); }
catch (error) {
  if (!previous) throw error;
  // Missing file, HTML instead of ODS, shifted columns, or incomplete bulletin: publish nothing.
  console.warn(`::warning::${error.message}. Se conserva el fichero anterior completo.`);
}
