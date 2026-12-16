// Descarga del servicio de datos abiertos del Ayuntamiento de Zaragoza los anuncios
// para jóvenes del CIPAJ (hoy Info Joven) y escribe public/data/cipaj.json.
// Uso: npm run cipaj (Node 22, sin dependencias). Si el servicio falla o trae datos
// raros, conserva el fichero anterior.
import { readFile, rename, writeFile } from "node:fs/promises";
import { adsUrl, buildSnapshot, findProblem, parseAdsPage, parseTypes, serialize, shouldWrite, typesUrl } from "./cipaj.mjs";

const OUTPUT = new URL("../public/data/cipaj.json", import.meta.url);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
      return await res.json();
    } catch (error) {
      if (attempt === 3) throw error;
      await wait(5000 * attempt);
    }
  }
}

// La fecha de hoy en España.
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());

async function main() {
  const types = parseTypes(await getJson(typesUrl()));
  const first = parseAdsPage(await getJson(adsUrl(0)));
  const rawAds = [...first.result];
  // Hasta tener todos, de 500 en 500 y sin prisa: es un servicio público.
  while (rawAds.length < first.total && rawAds.length < 5000) {
    const page = parseAdsPage(await getJson(adsUrl(rawAds.length)));
    if (!page.result.length) break;
    rawAds.push(...page.result);
    await wait(500);
  }

  const snapshot = buildSnapshot({ checked: today, types, total: first.total, rawAds });
  const problem = findProblem(snapshot);
  if (problem) throw new Error(`No se publican los anuncios del CIPAJ: ${problem}`);

  const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
  if (!shouldWrite(snapshot, previousText)) {
    return console.log(`Sin cambios: ${snapshot.total} anuncios, como en la última comprobación.`);
  }
  const temp = new URL("../public/data/cipaj.json.tmp", import.meta.url);
  await writeFile(temp, serialize(snapshot));
  await rename(temp, OUTPUT);
  console.log(`Anuncios del CIPAJ, ${today}: ${snapshot.total} en el servicio, ${snapshot.ads.length} guardados, ${types.length} tipos.`);
}

try {
  await main();
} catch (error) {
  const previous = await readFile(OUTPUT, "utf8").catch(() => null);
  if (!previous) throw error;
  console.warn(`::warning::${error.message}. Se conserva el fichero anterior.`);
}
