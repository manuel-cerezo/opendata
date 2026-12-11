// Descarga el estado de los piezómetros de referencia del boletín hidrológico del
// MITECO y escribe public/data/subterraneas.json. Uso: npm run subterraneas
// (Node 22, sin dependencias). El Ministerio lo actualiza una vez al mes.
import { readFile, writeFile } from "node:fs/promises";
import { buildGroundwater, findProblem, serialize } from "./subterraneas.mjs";

const SERVICES = "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services";
const SITUATION = "Piezómetros_Situacion_Evolucion_Mensual";
const SERIES = "Evolucion_Mensual_2";
const OUTPUT = new URL("../public/data/subterraneas.json", import.meta.url);
const PAGE = 2000;

const layer = (service) => `${SERVICES}/${encodeURIComponent(service)}/FeatureServer/0`;

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const body = await res.json();
  // ArcGIS devuelve los errores con un 200.
  if (body.error) throw new Error(`${url}: ${body.error.message}`);
  return body;
}

async function query(service, params) {
  const rows = [];
  for (;;) {
    const url = new URL(`${layer(service)}/query`);
    url.search = new URLSearchParams({
      where: "1=1",
      returnGeometry: "false",
      f: "json",
      resultOffset: String(rows.length),
      resultRecordCount: String(PAGE),
      orderByFields: "OBJECTID",
      ...params,
    });
    const body = await getJson(url);
    rows.push(...body.features.map((f) => f.attributes));
    if (!body.exceededTransferLimit || body.features.length === 0) return rows;
  }
}

// Algunos nombres de campo llevan tildes mal codificadas: se buscan por el principio.
const field = (row, start) => row[Object.keys(row).find((key) => key.startsWith(start))];

const info = await getJson(`${layer(SITUATION)}?f=json`);
const edited = info.editingInfo?.dataLastEditDate ?? info.editingInfo?.lastEditDate;
const updated = edited ? new Date(edited).toISOString().slice(0, 10) : null;

const stations = (await query(SITUATION, { outFields: "*" })).map((r) => ({
  code: r["Código_piezómetro"],
  name: r["Nombre_piezómetro"],
  basin: r["Demarcación"],
  basinCode: r.COD_DEM_ID,
  province: r.Provincia,
  aquifer: r.MSBT,
  situation: r.Situacion,
  evolution: field(r, "Evoluci"),
}));

const measures = (
  await query(SERIES, { where: "Cota_Valores IS NOT NULL", outFields: "PIEZCOD,mes__nº_,año_hidrológico,Cota_Valores" })
).map((r) => ({ code: r.PIEZCOD, hydroYear: r["año_hidrológico"], month: r["mes__nº_"], value: r.Cota_Valores }));

const snapshot = buildGroundwater(stations, measures, updated);

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(snapshot, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publican las aguas subterráneas de ${snapshot.month}: ${problem}.`);

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: el último dato sigue siendo el de ${snapshot.month}.`);
} else {
  await writeFile(OUTPUT, text);
  const low = snapshot.stations.filter((s) => s.level === "bajo").length;
  const measured = snapshot.stations.filter((s) => s.level !== null).length;
  console.log(`Aguas subterráneas de ${snapshot.month}: ${low} de ${measured} piezómetros con nivel bajo.`);
}
