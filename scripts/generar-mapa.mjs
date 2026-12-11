// Genera src/data/spainMap.json, el mapa de fondo de la web. Solo hay que
// volver a ejecutarlo para cambiar el encuadre o el detalle: npm run mapa
// Fuentes: provincias del IGN (es-atlas), países de Natural Earth (world-atlas),
// cuencas del boletín hidrológico del MITECO y demarcaciones de las islas, Ceuta y
// Melilla, que el boletín no cubre.
import { writeFile } from "node:fs/promises";

const PROVINCES = "https://unpkg.com/es-atlas@0.6.0/es/provinces.json";
const COUNTRIES = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json";
/** maxAllowableOffset simplifica los contornos, en grados. */
const BASINS =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/DDHH/FeatureServer/0/query" +
  "?where=1%3D1&outFields=NOM_DEMAR&outSR=4326&maxAllowableOffset=0.015&geometryPrecision=4&f=geojson";
/** Baleares (111), las siete de Canarias (121–127), Ceuta (150) y Melilla (160). */
const ISLAND_CODES = ["111", "121", "122", "123", "124", "125", "126", "127", "150", "160"];
const ISLANDS =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/Demarcaciones/FeatureServer/0/query" +
  `?where=${encodeURIComponent(`COD_DEMAR IN (${ISLAND_CODES.map((c) => `'${c}'`).join(",")})`)}` +
  "&outFields=COD_DEMAR&outSR=4326&maxAllowableOffset=0.002&geometryPrecision=4&f=geojson";
const OUTPUT = new URL("../src/data/spainMap.json", import.meta.url);

// Grados -> unidades del mapa. La longitud se estrecha según el coseno de 40°.
// lat0 deja sitio abajo a Melilla, que está más al sur que el resto.
const projection = { lon0: -14.9, lat0: 44.1, kx: 36.8, ky: 48 };
const size = { width: 712, height: 432 };
/** Recuadro de Canarias, en su propia escala. */
const canary = { lon0: -18.3, lat0: 29.5, kx: 22, ky: 28 };
/** Los países vecinos se cortan aquí, fuera de la vista incluso en pantallas muy anchas. */
const LIMITS = { west: -30, east: 17, south: 28, north: 52 };
/** Distancia mínima entre puntos, en unidades del mapa. */
const DETAIL = { spain: 1.1, neighbours: 2, tiny: 0.25 };
/** Ceuta y Melilla miden unos pocos kilómetros: necesitan más detalle. */
const TINY = ["150", "160"];

const getJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
};

const project = (p) => ([lon, lat]) => [(lon - p.lon0) * p.kx, (p.lat0 - lat) * p.ky];
const isCanary = ([lon]) => lon < -12;

/** Arcos del TopoJSON en grados y ya simplificados: así las fronteras siguen encajando. */
function decodeArcs({ arcs, transform: { scale, translate } }, detail) {
  return arcs.map((arc) => {
    let x = 0;
    let y = 0;
    const points = arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
    });
    const toMap = project(projection);
    const kept = [points[0]];
    for (const point of points.slice(1, -1)) {
      const [ax, ay] = toMap(kept.at(-1));
      const [bx, by] = toMap(point);
      if (Math.abs(ax - bx) + Math.abs(ay - by) > detail) kept.push(point);
    }
    if (points.length > 1) kept.push(points.at(-1));
    return kept;
  });
}

function rings(geometry, arcs) {
  const list = geometry.type === "Polygon" ? geometry.arcs : (geometry.arcs ?? []).flat();
  return list.map((indices) =>
    indices.flatMap((i, n) => {
      const arc = i >= 0 ? arcs[i] : [...arcs[~i]].reverse();
      return n === 0 ? arc : arc.slice(1);
    }),
  );
}

/** Trazado con desplazamientos relativos en décimas, que ocupa la mitad. */
function path(points) {
  const tenths = points.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]);
  const steps = tenths.slice(1).map(([x, y], i) => {
    const [px, py] = tenths[i];
    const sy = (y - py) / 10;
    return `${(x - px) / 10}${sy < 0 ? "" : " "}${sy}`;
  });
  return `M${tenths[0][0] / 10} ${tenths[0][1] / 10}l${steps.join(" ")}z`;
}

const spain = await getJson(PROVINCES);
const spainArcs = decodeArcs(spain, DETAIL.spain);
const provinces = spain.objects.provinces.geometries
  .filter((g) => Number(g.id) >= 1 && Number(g.id) <= 52)
  .map((g) => {
    const all = rings(g, spainArcs);
    const inset = isCanary(all[0][0]);
    const d = all.map((ring) => path(ring.map(project(inset ? canary : projection)))).join("");
    return { code: g.id, d, ...(inset ? { inset } : {}) };
  })
  .sort((a, b) => a.code.localeCompare(b.code));

const clamp = ([lon, lat]) => [
  Math.max(LIMITS.west, Math.min(LIMITS.east, lon)),
  Math.max(LIMITS.south, Math.min(LIMITS.north, lat)),
];
const inView = (ring) =>
  ring.some(
    ([lon, lat]) =>
      lon > LIMITS.west && lon < LIMITS.east && lat > LIMITS.south && lat < LIMITS.north,
  );
const world = await getJson(COUNTRIES);
const worldArcs = decodeArcs(world, DETAIL.neighbours);
const neighbours = world.objects.countries.geometries
  .filter((g) => g.properties.name !== "Spain")
  .flatMap((g) => rings(g, worldArcs))
  .filter((ring) => ring.length > 5 && inView(ring))
  .map((ring) => path(ring.map(clamp).map(project(projection))))
  .join("");

/** Superficie del anillo, en unidades del mapa al cuadrado. */
const area = (ring) =>
  Math.abs(ring.reduce((sum, [x, y], i) => sum + x * ring.at(i - 1)[1] - ring.at(i - 1)[0] * y, 0)) / 2;
const basins = (await getJson(BASINS)).features
  .map(({ properties, geometry }) => ({
    // Igual que en scripts/embalses.mjs, para poder cruzarlos.
    name: properties.NOM_DEMAR.trim().replace(/ - /g, "-"),
    d: (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates)
      .flat()
      .map((ring) => ring.map(project(projection)))
      .filter((ring) => area(ring) > 2)
      .map(path)
      .join(""),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "es"));

/** Quita los puntos que están a menos de `detail` del anterior. */
const thin = (ring, detail) => {
  const kept = [ring[0]];
  for (const point of ring.slice(1, -1)) {
    const [ax, ay] = kept.at(-1);
    if (Math.abs(ax - point[0]) + Math.abs(ay - point[1]) > detail) kept.push(point);
  }
  return [...kept, ring.at(-1)];
};
const round = (n) => Math.round(n * 10) / 10;
const islands = (await getJson(ISLANDS)).features
  .map(({ properties, geometry }) => {
    const code = properties.COD_DEMAR.trim();
    const inset = code.startsWith("12");
    const tiny = TINY.includes(code);
    const all = (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates)
      .flat()
      .map((ring) => thin(ring.map(project(inset ? canary : projection)), tiny ? DETAIL.tiny : DETAIL.spain));
    const largest = all.reduce((a, b) => (area(b) > area(a) ? b : a));
    const kept = all.filter((ring) => ring === largest || area(ring) > (tiny ? 0.05 : 0.4));
    const xs = largest.map(([x]) => x);
    const ys = largest.map(([, y]) => y);
    // El centro del recuadro de la mayor de sus tierras, para la etiqueta y la zona sensible.
    const centre = [round((Math.min(...xs) + Math.max(...xs)) / 2), round((Math.min(...ys) + Math.max(...ys)) / 2)];
    return { code, d: kept.map(path).join(""), centre, ...(inset ? { inset } : {}) };
  })
  .sort((a, b) => a.code.localeCompare(b.code));
if (islands.length !== ISLAND_CODES.length) throw new Error(`Faltan demarcaciones: ${islands.map((i) => i.code)}`);

await writeFile(OUTPUT, JSON.stringify({ ...size, projection, neighbours, provinces, basins, islands }));
console.log(`${provinces.length} provincias, ${basins.length} cuencas y ${islands.length} demarcaciones de islas, Ceuta y Melilla`);
