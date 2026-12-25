// Descarga de la API agroalimentaria de la Comisión Europea el precio del aceite de oliva en origen
// de cada semana, que le comunica España, y lo escribe en public/data/aceite.json (OD-64).
// Uso: npm run aceite   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { OIL_GRADES, OIL_START, addDays } from "../src/constants/oliveOil.ts";
import { MARKET_WEEKS, NATIONAL, buildOil, findProblem, revisions, serialize } from "./aceite.mjs";

// La dirección antigua (www.ec.europa.eu/agrifood/api) sigue abierta solo mientras dure el cambio.
const API = "https://api.tech.ec.europa.eu/agrifood/api/oliveOil/prices";
const OUTPUT = new URL("../public/data/aceite.json", import.meta.url);
const OLD_DAYS = 21;

const today = new Date().toISOString().slice(0, 10);
const spanishDate = (date) => date.split("-").reverse().join("/");

async function getPrices(from, filters = {}) {
  const query = new URLSearchParams({
    memberStateCodes: "ES",
    products: OIL_GRADES.map((g) => g.product).join(","),
    beginDate: spanishDate(from),
    endDate: spanishDate(today),
    ...filters,
  });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}?${query}`, { signal: AbortSignal.timeout(90_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const records = await res.json();
      if (!Array.isArray(records) || !records.length) throw new Error("respuesta vacía");
      return records;
    } catch (error) {
      if (attempt >= 3) throw new Error(`Comisión Europea, precios del aceite: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
    }
  }
}

// Toda la serie de la media nacional (1 MB) y, de los mercados, solo lo reciente: enteros son 9 MB.
const national = await getPrices(OIL_START, { markets: NATIONAL });
const local = await getPrices(addDays(today, -7 * (MARKET_WEEKS + 4)));

const data = buildOil(national, local.filter((r) => r.market !== NATIONAL));
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const published = previousText && JSON.parse(previousText);
const problem = findProblem(data, published, today);
if (problem) throw new Error(`No se publican los precios del aceite: ${problem}.`);

const last = data.weeks.at(-1);
if (published) {
  for (const r of revisions(data, published)) {
    console.log(`Revisado: ${r.name}, semana del ${r.week}, de ${r.before} a ${r.after} €/100 kg.`);
  }
}
if (addDays(last, 6 + OLD_DAYS) < today) {
  console.log(`::warning::La Comisión Europea no da precios del aceite desde la semana del ${last}.`);
}
const text = serialize(data);
if (text === previousText) {
  console.log(`Sin cambios en los precios del aceite (semana del ${last}).`);
} else {
  await writeFile(OUTPUT, text);
  const prices = OIL_GRADES.map(({ key, name }) => `${name} ${data.spain[key].at(-1)}`).join(", ");
  console.log(`Precios del aceite hasta la semana del ${last}, en €/100 kg: ${prices}. ${Buffer.byteLength(text)} bytes.`);
}
