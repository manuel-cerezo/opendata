// Descarga el último informe mensual de sequía y escasez del Observatorio
// Nacional de la Sequía (MITECO), lee el escenario de escasez de cada unidad
// territorial de su anexo 3 y escribe public/data/escasez.json.
// Uso: npm run escasez (Node 22, con pdfjs-dist: hace falta npm ci). El
// Ministerio lo publica a primeros de mes; si el informe trae algo raro, se
// conserva el fichero anterior.
import { readFile, writeFile } from "node:fs/promises";
import { PAGE_URL, buildScarcity, findLinks, findProblem, monthName, parseAnnex, serialize } from "./escasez.mjs";
import { readPdf } from "./pdf.mjs";

const OUTPUT = new URL("../public/data/escasez.json", import.meta.url);
// El servidor del Ministerio rechaza algunas peticiones sin navegador.
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; opendata)" };

async function get(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

const links = findLinks(await (await get(PAGE_URL)).text());
if (!links.annex) throw new Error(`No se encuentra el anexo 3 del informe en ${PAGE_URL}`);

const res = await get(links.annex);
const modified = res.headers.get("last-modified");
const updated = modified ? new Date(modified).toISOString().slice(0, 10) : null;
const pages = await readPdf(new Uint8Array(await res.arrayBuffer()));
const snapshot = buildScarcity(parseAnnex(pages), { ...links, updated });

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(snapshot, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publica la escasez a ${snapshot.date}: ${problem}.`);

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: el último informe sigue siendo el de ${monthName(snapshot.report)}.`);
} else {
  await writeFile(OUTPUT, text);
  const { count } = snapshot;
  console.log(
    `Escasez a ${snapshot.date} (informe de ${monthName(snapshot.report)}): ` +
      `${count.emergencia} UTE en emergencia, ${count.alerta} en alerta, ${count.prealerta} en prealerta y ${count.normalidad} en normalidad.`,
  );
}
