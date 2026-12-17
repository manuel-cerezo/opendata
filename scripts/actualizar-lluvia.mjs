// Descarga la lluvia de la última semana del boletín hidrológico del MITECO y
// escribe public/data/lluvia.json. Uso: npm run lluvia   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { cleanStations } from "./duplicados.mjs";
import { buildRain, findProblem, serialize, weekWindow } from "./lluvia.mjs";

const SERVICES = "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services";
const OUTPUT = new URL("../public/data/lluvia.json", import.meta.url);
const PAGE = 2000;

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);

async function query(service, params) {
  const rows = [];
  for (;;) {
    const url = new URL(`${SERVICES}/${service}/FeatureServer/0/query`);
    url.search = new URLSearchParams({
      where: "1=1",
      returnGeometry: "false",
      f: "json",
      resultOffset: String(rows.length),
      resultRecordCount: String(PAGE),
      ...params,
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`${service}: HTTP ${res.status}`);
    const body = await res.json();
    // ArcGIS devuelve los errores con un 200.
    if (body.error) throw new Error(`${service}: ${body.error.message}`);
    rows.push(...body.features.map((f) => ({ ...f.attributes, lon: f.geometry?.x, lat: f.geometry?.y })));
    if (!body.exceededTransferLimit || body.features.length === 0) return rows;
  }
}

/** El campo OBJECTID de cada servicio, que crece con cada carga del Ministerio. */
async function objectIdField(service) {
  const res = await fetch(`${SERVICES}/${service}/FeatureServer/0?f=json`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${service}: HTTP ${res.status}`);
  const field = (await res.json()).objectIdField;
  if (!field) throw new Error(`${service}: no se encuentra el campo OBJECTID`);
  return field;
}

// Si el Ministerio carga una semana dos veces (como hizo con los embalses el 8/12/2026,
// OD-74), se cuenta una sola fila por estación y fecha: la última que cargó.
const [mapOid, totalOid] = await Promise.all([objectIdField("Pluviometros_Mapa"), objectIdField("Pluviometros_Total")]);

// Las estaciones, con sus coordenadas y la lluvia de la última semana.
const current = cleanStations(
  "Pluviometros_Mapa",
  (
    await query("Pluviometros_Mapa", {
      outFields: `${mapOid},PLUVIOMETRO_ID,pluviometro_nombre,zona_nombre,Precipitacion,Fecha,boletin_num`,
      orderByFields: "PLUVIOMETRO_ID",
      returnGeometry: "true",
      outSR: "4326",
    })
  ).map((r) => ({ ...r, id: r.PLUVIOMETRO_ID, date: r.Fecha == null ? null : isoDate(r.Fecha), order: r[mapOid] })),
  ["Precipitacion"],
);
const dates = [...new Set(current.map((r) => isoDate(r.Fecha)))];
if (dates.length !== 1) throw new Error(`Pluviometros_Mapa mezcla fechas: ${dates.join(", ")}`);
const [date] = dates;
const [week] = new Set(current.map((r) => r.boletin_num));

// Las mismas fechas de todos los años desde 1995.
const history = cleanStations(
  "Pluviometros_Total",
  (
    await query("Pluviometros_Total", {
      where: `boletin_num IN (${weekWindow(week).join(",")})`,
      outFields: `${totalOid},pluviometro_id,Precipitacion,Fecha`,
      orderByFields: totalOid,
    })
  ).map((r) => ({ id: r.pluviometro_id, date: isoDate(r.Fecha), order: r[totalOid], rain: r.Precipitacion })),
  ["rain"],
).map(({ id, date, rain }) => ({ id, date, rain }));

const snapshot = buildRain(
  current.map((r) => ({
    id: r.PLUVIOMETRO_ID,
    name: r.pluviometro_nombre,
    zone: r.zona_nombre,
    rain: r.Precipitacion,
    lon: r.lon,
    lat: r.lat,
  })),
  history,
  date,
);

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(snapshot, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publica la lluvia del ${date}: ${problem}.`);

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: la última lluvia sigue siendo la del ${date}.`);
} else {
  await writeFile(OUTPUT, text);
  console.log(`Lluvia del ${date}: ${snapshot.stations.length} estaciones, medias desde ${snapshot.since}.`);
}
