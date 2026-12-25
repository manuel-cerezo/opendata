// Descarga las fichas de las siete islas de Canarias del último informe de
// seguimiento de los planes hidrológicos (MITECO), lee cuánta agua desalada y
// regenerada se suministró cada año, y el nivel del agua subterránea en los puntos de
// control de Tenerife, y escribe public/data/agua-canarias.json.
// Uso: npm run agua-canarias (Node 22, con pdfjs-dist: hace falta npm ci). El
// informe es anual: se lanza a mano cuando sale uno nuevo, sin acción de GitHub.
// Tarda algo más de un minuto: el robots.txt del Ministerio pide 10 segundos entre
// peticiones. Si una ficha trae algo raro, se conserva el fichero anterior.
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { ISLANDS, LEVEL_POINTS, PAGE_URL, buildSnapshot, findProblem, findSheets, modifiedDay, parseLevels, parseSheet, serialize } from "./agua-canarias.mjs";
import { readPdf } from "./pdf.mjs";

const OUTPUT = new URL("../public/data/agua-canarias.json", import.meta.url);
const CRAWL_DELAY = 10_000;
// El servidor del Ministerio rechaza algunas peticiones sin navegador.
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; opendata)" };

async function get(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

const edition = findSheets(await (await get(PAGE_URL)).text());
const parsed = {};
const levels = {};
const days = [];
for (const [slug, { name }] of Object.entries(ISLANDS)) {
  await wait(CRAWL_DELAY);
  const res = await get(edition.sheets[slug]);
  days.push(modifiedDay(res.headers.get("last-modified")));
  const pages = await readPdf(new Uint8Array(await res.arrayBuffer()));
  parsed[slug] = parseSheet(pages, name);
  if (LEVEL_POINTS[slug]) levels[slug] = parseLevels(pages, name, LEVEL_POINTS[slug]);
}
const updated = days.every(Boolean) ? days.sort().at(-1) : null;
const snapshot = buildSnapshot(parsed, levels, { ...edition, updated });

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(snapshot, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publica el agua de Canarias del informe de ${snapshot.report}: ${problem}.`);

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: el último informe sigue siendo el de ${snapshot.report}.`);
} else {
  await writeFile(OUTPUT, text);
  console.log(`Agua desalada y regenerada de Canarias, informe de ${snapshot.report} (${snapshot.years[0]} a ${snapshot.years.at(-1)}).`);
}
