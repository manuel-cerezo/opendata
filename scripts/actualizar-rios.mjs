// Descarga el caudal de los ríos del último boletín hidrológico del MITECO y
// escribe public/data/rios.json. Uso: npm run rios   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { cleanStations } from "./duplicados.mjs";
import { weekWindow } from "./lluvia.mjs";
import { buildRivers, findProblem, serialize } from "./rios.mjs";
import { cleanCapacity } from "./siluetas.mjs";

const SERVICES = "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services";
const OUTPUT = new URL("../public/data/rios.json", import.meta.url);
const PAGE = 2000;

/** Las presas que ya no retienen agua o aún no existen no regulan nada. */
const GONE = /proyecto|abandonad|construcci|inundada|aterrada|fuera de servicio/i;
/** El inventario tiene unas 3.200 presas: menos es que ha llegado a medias. */
const MIN_DAMS = 2500;

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);

async function query(service, params, layer = 0) {
  const rows = [];
  for (;;) {
    const url = new URL(`${SERVICES}/${service}/FeatureServer/${layer}/query`);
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
const [mapOid, totalOid] = await Promise.all([objectIdField("Caudales_Mapa"), objectIdField("Caudales_Total")]);

// Las estaciones, con sus coordenadas y el caudal del último boletín. Las que
// no dan dato esa semana vienen sin caudal (y a veces sin fecha).
const current = cleanStations(
  "Caudales_Mapa",
  (
    await query("Caudales_Mapa", {
      outFields: `${mapOid},cod_estaci,Nombre,Rio,ambito_nombre,caudal,fecha,boletin_num`,
      orderByFields: "cod_estaci",
      returnGeometry: "true",
      outSR: "4326",
    })
  ).map((r) => ({ ...r, id: r.cod_estaci, date: r.fecha == null ? null : isoDate(r.fecha), order: r[mapOid] })),
  ["caudal"],
);
const dated = current.filter((r) => r.fecha != null);
const dates = [...new Set(dated.map((r) => isoDate(r.fecha)))];
if (dates.length !== 1) throw new Error(`Caudales_Mapa mezcla fechas: ${dates.join(", ")}`);
const [date] = dates;
const weeks = [...new Set(dated.map((r) => r.boletin_num))];
if (weeks.length !== 1) throw new Error(`Caudales_Mapa mezcla boletines: ${weeks.join(", ")}`);

// Las mismas fechas de todos los años desde 2001.
const history = cleanStations(
  "Caudales_Total",
  (
    await query("Caudales_Total", {
      where: `boletin_num IN (${weekWindow(weeks[0]).join(",")})`,
      outFields: `${totalOid},cod_estaci,caudal,fecha`,
      orderByFields: totalOid,
    })
  )
    .filter((r) => r.fecha != null)
    .map((r) => ({ id: r.cod_estaci, date: isoDate(r.fecha), order: r[totalOid], flow: r.caudal })),
  ["flow"],
).map(({ id, date, flow }) => ({ id, date, flow }));

// Las presas del Inventario de Presas y Embalses del MITECO, para saber qué
// estaciones están justo debajo de una y miden lo que suelta el embalse.
const inventory = await query("UP_Presas_y_embalses", {
  outFields: "NOMBRE,CAUCE,FASE,NMN_CAPAC",
  orderByFields: "FID",
  returnGeometry: "true",
  outSR: "4326",
});
if (inventory.length < MIN_DAMS) throw new Error(`El inventario de presas solo trae ${inventory.length}.`);
const dams = inventory
  .filter((r) => r.NOMBRE?.trim() && Number.isFinite(r.lon) && Number.isFinite(r.lat) && !GONE.test(r.FASE ?? ""))
  .map((r) => ({ name: r.NOMBRE, river: r.CAUCE ?? "", capacity: cleanCapacity(Number(r.NMN_CAPAC)), lon: r.lon, lat: r.lat }));

const snapshot = buildRivers(
  current.map((r) => ({
    id: r.cod_estaci,
    name: r.Nombre,
    river: r.Rio,
    zone: r.ambito_nombre ?? "",
    // Sin fecha, el caudal no es de este boletín.
    flow: r.fecha == null ? null : r.caudal,
    lon: r.lon,
    lat: r.lat,
  })),
  history,
  date,
  dams,
);

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(snapshot, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publica el caudal de los ríos del ${date}: ${problem}.`);

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: el último caudal sigue siendo el del ${date}.`);
} else {
  await writeFile(OUTPUT, text);
  const measured = snapshot.stations.filter((s) => s.flow !== null).length;
  console.log(
    `Caudal de los ríos del ${date}: ${measured} de ${snapshot.stations.length} estaciones con dato, referencia desde ${snapshot.since}.`,
  );
  console.log(
    `Bajo una presa: ${snapshot.stations
      .filter((s) => s.dam)
      .map((s) => `${s.river} en ${s.place} (${s.dam})`)
      .join(", ")}.`,
  );
}
