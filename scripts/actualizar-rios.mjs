// Descarga el caudal de los ríos del último boletín hidrológico del MITECO y
// escribe public/data/rios.json. Uso: npm run rios   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { weekWindow } from "./lluvia.mjs";
import { buildRivers, findProblem, serialize } from "./rios.mjs";

const SERVICES = "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services";
const OUTPUT = new URL("../public/data/rios.json", import.meta.url);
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

// Las estaciones, con sus coordenadas y el caudal del último boletín. Las que
// no dan dato esa semana vienen sin caudal (y a veces sin fecha).
const current = await query("Caudales_Mapa", {
  outFields: "cod_estaci,Nombre,Rio,ambito_nombre,caudal,fecha,boletin_num",
  orderByFields: "cod_estaci",
  returnGeometry: "true",
  outSR: "4326",
});
const dated = current.filter((r) => r.fecha != null);
const dates = [...new Set(dated.map((r) => isoDate(r.fecha)))];
if (dates.length !== 1) throw new Error(`Caudales_Mapa mezcla fechas: ${dates.join(", ")}`);
const [date] = dates;
const weeks = [...new Set(dated.map((r) => r.boletin_num))];
if (weeks.length !== 1) throw new Error(`Caudales_Mapa mezcla boletines: ${weeks.join(", ")}`);

// Las mismas fechas de todos los años desde 2001.
const history = (
  await query("Caudales_Total", {
    where: `boletin_num IN (${weekWindow(weeks[0]).join(",")})`,
    outFields: "cod_estaci,caudal,fecha",
    orderByFields: "OBJECTID_12_13",
  })
)
  .filter((r) => r.fecha != null)
  .map((r) => ({ id: r.cod_estaci, date: isoDate(r.fecha), flow: r.caudal }));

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
}
