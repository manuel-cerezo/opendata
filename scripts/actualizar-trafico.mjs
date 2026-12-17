// Descarga de la DGT los fallecidos en carretera: el informe diario a 24 horas en
// vías interurbanas (PDF, provisional) y las series del último anuario (XLSX,
// definitivo), y los escribe en public/data/trafico.json (OD-61).
// Uso: npm run trafico   (Node 22; lee el PDF con pdfjs-dist)
import { readFile, writeFile } from "node:fs/promises";
import { readPdf } from "./pdf.mjs";
import {
  DAILY_URL,
  PROVINCES_URL,
  buildRoadDeaths,
  findProblem,
  readDaily,
  readProvinces,
  readYearbook,
  serialize,
  yearbookUrl,
} from "./trafico.mjs";

const OUTPUT = new URL("../public/data/trafico.json", import.meta.url);
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; opendata)" };

async function download(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(60_000) });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return new Uint8Array(await res.arrayBuffer());
    } catch (error) {
      if (attempt >= 3) throw new Error(`DGT: ${url}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
    }
  }
}

const [dailyPdf, provincesPdf] = await Promise.all([download(DAILY_URL), download(PROVINCES_URL)]);
if (!dailyPdf || !provincesPdf) throw new Error("DGT: no está el informe diario");
const daily = readDaily(await readPdf(dailyPdf));
const provinces = readProvinces(await readPdf(provincesPdf));

// El anuario de un año sale durante el siguiente: el más reciente que haya.
let yearbook = null;
let yearbookYear = daily.year - 1;
for (; yearbookYear >= daily.year - 3; yearbookYear--) {
  const bytes = await download(yearbookUrl(yearbookYear));
  if (bytes) {
    yearbook = readYearbook(bytes);
    break;
  }
}
if (!yearbook) throw new Error(`DGT: no hay anuario de ${daily.year - 3} a ${daily.year - 1}`);

const data = buildRoadDeaths({ daily, provinces, yearbook, yearbookYear });
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(data, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publican los fallecidos en carretera: ${problem}.`);

// El anuario cuenta lo mismo que el informe diario del año anterior: si no, avisa.
const full = data.months[daily.year - 1];
if (full && !data.provisional.includes(daily.year - 1)) {
  const definitive = full.reduce((a, b) => a + b, 0);
  const provisional = daily.previous.deaths.reduce((a, b) => a + (b ?? 0), 0);
  if (definitive !== provisional) {
    console.log(`::warning::El anuario da ${definitive} fallecidos en ${daily.year - 1} y el informe diario, ${provisional}.`);
  }
}

const text = serialize(data);
if (text === previousText) {
  console.log(`Sin cambios en los fallecidos en carretera (hasta el ${data.until}).`);
} else {
  await writeFile(OUTPUT, text);
  console.log(
    `Fallecidos a 24 h en vías interurbanas hasta el ${data.until}: ${data.spain.deaths.current}` +
      ` (${data.spain.deaths.previous} en ${data.year - 1}). Anuario de ${yearbookYear}.`,
  );
}
