// Genera src/data/teletextMap.json: el mapa de España hecho a bloques, para la
// previsión de lluvia del teletexto. Sale de spainMap.json, así que hay que
// ejecutarlo después de npm run mapa: npm run mapa-teletexto
import { readFile, writeFile } from "node:fs/promises";

const INPUT = new URL("../src/data/spainMap.json", import.meta.url);
const OUTPUT = new URL("../src/data/teletextMap.json", import.meta.url);

const CELL = 8;
/** Encuadre de la península y Baleares, en unidades del mapa. */
const FRAME = { x: 202, y: 24, columns: 64, rows: 55 };
/** Recuadro de Canarias, en bloques, y cuánto se amplían las islas. */
const CANARY = { x: 39, y: 40, width: 25, height: 14, scale: 1.55 };
/** Dónde empiezan las islas, en unidades del mapa: deja sitio al rótulo. */
const CANARY_ORIGIN = { x: FRAME.x + (CANARY.x + 2) * CELL, y: FRAME.y + (CANARY.y + 3) * CELL };
/** Son tan pequeñas que hay que ponerlas a mano, algo separadas de la costa. */
const CITIES = [
  { code: "51", name: "Ceuta", x: 18, y: 50, width: 2 },
  { code: "52", name: "Melilla", x: 26, y: 53, width: 2 },
];
/** Puntos de prueba por lado de cada bloque. */
const SAMPLES = 4;

/** Contornos de un trazado de generar-mapa.mjs: "M" absoluto y luego todo relativo. */
function rings(d) {
  return d.split("z").filter(Boolean).map((ring) => {
    const [first, ...steps] = ring.match(/-?[\d.]+ ?-?[\d.]+/g).map((pair) => pair.match(/-?[\d.]+/g).map(Number));
    let [x, y] = first;
    return [first, ...steps.map(([dx, dy]) => [(x += dx), (y += dy)])];
  });
}

function inside(polygon, x, y) {
  let result = false;
  for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) result = !result;
    }
  }
  return result;
}

const { provinces } = JSON.parse(await readFile(INPUT, "utf8"));
const shapes = provinces.filter(({ code }) => !CITIES.some((c) => c.code === code)).map(({ code, d, inset }) => {
  const polygon = rings(d).map((ring) => ring.map(([x, y]) => (inset ? [x * CANARY.scale + CANARY_ORIGIN.x, y * CANARY.scale + CANARY_ORIGIN.y] : [x, y])));
  const points = polygon.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return { code, polygon, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
});

/** Cuántas muestras del bloque caen en cada provincia; gana la que más tenga. */
function provinceOf(column, row) {
  const city = CITIES.find((c) => row === c.y && column >= c.x && column < c.x + c.width);
  if (city) return city.code;
  let best = { code: "  ", count: 0 };
  let covered = 0;
  for (const { code, polygon, box } of shapes) {
    let count = 0;
    for (let i = 0; i < SAMPLES * SAMPLES; i++) {
      const x = FRAME.x + (column + ((i % SAMPLES) + 0.5) / SAMPLES) * CELL;
      const y = FRAME.y + (row + (Math.floor(i / SAMPLES) + 0.5) / SAMPLES) * CELL;
      if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue;
      if (inside(polygon, x, y)) count++;
    }
    covered += count;
    if (count > best.count) best = { code, count };
  }
  // A las islas pequeñas hay que darles algo de ventaja.
  const needed = ["35", "38"].includes(best.code) ? 0.25 : 0.4;
  return covered >= SAMPLES * SAMPLES * needed ? best.code : "  ";
}

const rows = Array.from({ length: FRAME.rows }, (_, row) =>
  Array.from({ length: FRAME.columns }, (_, column) => provinceOf(column, row)).join(""),
);
await writeFile(OUTPUT, `${JSON.stringify({ columns: FRAME.columns, canary: CANARY, cities: CITIES, rows }, null, 1)}\n`);
console.log(rows.join("\n"));
