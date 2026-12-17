// Mira, sin descargar el PDF, si el Observatorio Nacional de la Sequía ha
// publicado un informe de sequía y escasez que aún no está en
// public/data/escasez.json. Solo usa Node: va antes de npm ci en la acción.
// Escribe nuevo=true|false en $GITHUB_OUTPUT (si existe) y lo dice por consola.
import { appendFile, readFile } from "node:fs/promises";
import { PAGE_URL, findLinks, hasNewReport, modifiedDay } from "./escasez.mjs";

const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; opendata)" };
const timeout = () => AbortSignal.timeout(60_000);

const page = await fetch(PAGE_URL, { headers: HEADERS, signal: timeout() });
if (!page.ok) throw new Error(`${PAGE_URL}: HTTP ${page.status}`);
const { annex } = findLinks(await page.text());
if (!annex) throw new Error(`No se encuentra el anexo 3 del informe en ${PAGE_URL}`);

const head = await fetch(annex, { method: "HEAD", headers: HEADERS, signal: timeout() });
if (!head.ok) throw new Error(`${annex}: HTTP ${head.status}`);
const updated = modifiedDay(head.headers.get("last-modified"));

const previousText = await readFile(new URL("../public/data/escasez.json", import.meta.url), "utf8").catch(() => null);
const isNew = hasNewReport(previousText && JSON.parse(previousText), { annex, updated });
console.log(isNew ? `Hay informe nuevo: ${decodeURIComponent(annex)} (${updated ?? "sin fecha"}).` : "No hay informe nuevo.");
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `nuevo=${isNew}\n`);
