// Lógica pura de las siluetas de los embalses (sin red), para poder probarla.
//
// Casa cada embalse del boletín con su polígono del Inventario de Presas y
// Embalses del MITECO y lo convierte en un trazo SVG pequeño.

/** Más lejos de esto, un polígono no puede ser el embalse. */
export const MAX_KM = 10;
/** Polígonos más pequeños que esto (0,1 ha) son diques o errores, no embalses. */
const MIN_AREA_KM2 = 0.001;
/** Lado mayor de cada silueta, en unidades del dibujo. */
export const SIZE = 400;
/** Detalle que se pierde al simplificar, en parte del lado mayor. */
const TOLERANCE = 0.006;
/** Islas, colas y charcas más pequeñas que esto, respecto a la parte mayor, no se dibujan. */
const MIN_RING = 0.004;
/** Radios del agua: uno por cada 5 % de la superficie. */
export const STEPS = 20;
/** Celdas del lado mayor al medir qué parte del embalse cubre cada radio. */
const GRID = 240;

const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON = 111.32;

// --- Nombres ---------------------------------------------------------------

const STOP = new Set([
  "embalse", "presa", "pantano", "contraembalse", "azud", "sistema",
  "de", "del", "d", "la", "el", "los", "las", "l", "y", "o", "e", "en",
]);
const ABBREVIATIONS = new Map([
  ["sta", "santa"], ["sto", "santo"], ["pto", "puerto"], ["na", "nuestra"], ["sa", "senora"],
  ["nstra", "nuestra"], ["sra", "senora"],
]);

/** "Guadalcacín II" -> "guadalcacin ii": minúsculas, sin tildes y sin signos. */
export const fold = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ª/g, "a")
    .replace(/º/g, "o");

/** Las palabras que cuentan: "Vellón,El-(Pedrezuela)" -> ["vellon", "pedrezuela"]. */
export function tokens(text) {
  return fold(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => ABBREVIATIONS.get(word) ?? word)
    .filter((word) => !STOP.has(word));
}

/**
 * Cada forma de llamar al embalse: el nombre entero y cada trozo entre guiones,
 * paréntesis, comas, barras u «ó». "Tremp ó Talárn" -> tremp talarn, tremp, talarn.
 */
export function nameVariants(name) {
  const pieces = name.split(/\s+[óo]\s+|[-()/,]/);
  const variants = [tokens(name), ...pieces.map(tokens)].filter((t) => t.length);
  const seen = new Set();
  return variants.filter((t) => {
    const key = t.join(" ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function close(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  // Una letra de diferencia: "Borbollón" y "Borbollon", "Eugui" y "Eúgui"...
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const tail = (x, y) => x.slice(i + 1) === y.slice(i + 1);
  if (a.length === b.length) return tail(a, b);
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

function overlap(a, b) {
  const shared = a.filter((word) => b.some((other) => close(word, other))).length;
  return (shared / a.length + shared / b.length) / 2;
}

/** Entre 0 y 1: cuánto se parecen dos nombres (1 = mismas palabras). */
export function nameScore(a, b) {
  let best = 0;
  for (const x of nameVariants(a)) for (const y of nameVariants(b)) best = Math.max(best, overlap(x, y));
  return best;
}

// --- Geometría -------------------------------------------------------------

/** Proyección plana en km alrededor de un punto: vale para el tamaño de un embalse. */
export function projector(lon0, lat0) {
  const kx = KM_PER_DEG_LON * Math.cos((lat0 * Math.PI) / 180);
  return ([lon, lat]) => [(lon - lon0) * kx, (lat - lat0) * KM_PER_DEG_LAT];
}

/** Área con signo de un anillo (fórmula del cordón). */
export function ringArea(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);
  }
  return sum / 2;
}

/** Superficie en km² de un polígono en [lon, lat] (los huecos restan). */
export function areaKm2(rings) {
  const project = projector(...rings[0][0]);
  return Math.abs(rings.reduce((sum, ring) => sum + ringArea(ring.map(project)), 0));
}

/** Par-impar: dentro si el punto cruza un número impar de bordes de todos los anillos. */
export function inside([x, y], rings) {
  let odd = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd;
    }
  }
  return odd;
}

function segmentDistance([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** Km entre un punto y un polígono (0 si está dentro). Anillos en [lon, lat]. */
export function distanceKm(lon, lat, rings) {
  const project = projector(lon, lat);
  const flat = rings.map((ring) => ring.map(project));
  if (inside([0, 0], flat)) return 0;
  let best = Infinity;
  for (const ring of flat) {
    for (let i = 1; i < ring.length; i++) best = Math.min(best, segmentDistance([0, 0], ring[i - 1], ring[i]));
  }
  return best;
}

/** Douglas-Peucker sobre un anillo cerrado: se queda con los puntos que dan la forma. */
export function simplify(ring, tolerance) {
  const points = ring.at(-1)[0] === ring[0][0] && ring.at(-1)[1] === ring[0][1] ? ring.slice(0, -1) : ring;
  if (points.length < 4) return points;
  // Se parte por el punto más lejano al primero para no perder la forma.
  let far = 0;
  points.forEach((p, i) => {
    if (Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > Math.hypot(points[far][0] - points[0][0], points[far][1] - points[0][1])) far = i;
  });
  const keep = new Uint8Array(points.length + 1);
  const closed = [...points, points[0]];
  keep[0] = keep[far] = keep[points.length] = 1;
  const stack = [[0, far], [far, points.length]];
  while (stack.length) {
    const [first, last] = stack.pop();
    let index = -1;
    let max = tolerance;
    for (let i = first + 1; i < last; i++) {
      const d = segmentDistance(closed[i], closed[first], closed[last]);
      if (d > max) {
        max = d;
        index = i;
      }
    }
    if (index >= 0) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// --- Cruce -----------------------------------------------------------------

/**
 * Capacidad del inventario en hm³. Algunas fichas la traen multiplicada por mil
 * millones (Terradets: 33.191.000.000): ningún embalse español pasa de 5.000 hm³.
 */
export function cleanCapacity(value) {
  if (!(value > 0)) return null;
  let capacity = value;
  while (capacity > 5000) capacity /= 1000;
  return capacity;
}

const ratio = (a, b) => (a > 0 && b > 0 ? Math.min(a, b) / Math.max(a, b) : null);
const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;

/**
 * Elige el polígono de cada embalse del boletín.
 *
 * @param reservoirs  embalses del boletín: { slug, name, lon, lat, capacity }
 * @param features    polígonos del inventario: { code, name, capacity, rings: [[lon, lat], ...][] }
 * @param manual      correspondencias revisadas a mano: { [slug]: code | code[] | null }
 * @returns una fila por embalse: { slug, name, code, feature, km, nameScore, capacityRatio, status, reason }
 *          con status "ok", "dudoso" (se dibuja, pero hay que mirarlo) o "sin" (no se dibuja).
 */
export function matchReservoirs(reservoirs, features, manual = {}) {
  const byCode = new Map(features.map((f) => [f.code, f]));
  const describe = (r, f, status, reason) => {
    if (!f) return { slug: r.slug, name: r.name, code: null, feature: null, status, reason };
    return {
      slug: r.slug,
      name: r.name,
      code: f.code,
      feature: f,
      km: round(distanceKm(r.lon, r.lat, f.rings), 1),
      nameScore: round(nameScore(r.name, f.name), 2),
      capacityRatio: ratio(r.capacity, f.capacity) === null ? null : round(ratio(r.capacity, f.capacity), 2),
      status,
      reason,
    };
  };

  const rows = reservoirs.map((r) => {
    if (r.slug in manual) {
      const code = manual[r.slug];
      if (code === null) return describe(r, null, "sin", "descartado a mano");
      // Varios códigos: el boletín suma embalses que se tocan (Guadalhorce-Guadalteba).
      const codes = [code].flat();
      const parts = codes.map((c) => byCode.get(c));
      const missing = codes.filter((_, i) => !parts[i]);
      if (missing.length) return describe(r, null, "sin", `el código ${missing.join(", ")} ya no está en el inventario`);
      const feature =
        parts.length === 1
          ? parts[0]
          : {
              code: codes,
              name: parts.map((f) => f.name).join(" + "),
              capacity: parts.reduce((sum, f) => sum + (f.capacity ?? 0), 0) || null,
              rings: parts.flatMap((f) => f.rings),
            };
      return describe(r, feature, "ok", "a mano");
    }

    // Una caja de MAX_KM alrededor del punto antes de medir de verdad.
    const dLat = MAX_KM / KM_PER_DEG_LAT;
    const dLon = MAX_KM / (KM_PER_DEG_LON * Math.cos((r.lat * Math.PI) / 180));
    let best = null;
    for (const f of features) {
      const [minLon, minLat, maxLon, maxLat] = f.bbox;
      if (r.lon < minLon - dLon || r.lon > maxLon + dLon || r.lat < minLat - dLat || r.lat > maxLat + dLat) continue;
      const km = distanceKm(r.lon, r.lat, f.rings);
      if (km > MAX_KM) continue;
      f.area ??= areaKm2(f.rings);
      if (f.area < MIN_AREA_KM2) continue;
      const names = nameScore(r.name, f.name);
      const capacity = ratio(r.capacity, f.capacity);
      // Pesa más el nombre, luego la capacidad y luego la cercanía.
      const score = 2 * names + (capacity ?? 0.3) + (1 - km / MAX_KM);
      if (!best || score > best.score) best = { f, score, km, names, capacity };
    }
    if (!best) return describe(r, null, "sin", `ningún embalse del inventario a menos de ${MAX_KM} km`);

    const { f, km, names, capacity } = best;
    const sameName = names >= 0.6;
    const sameSize = capacity !== null && capacity >= 0.75;
    if (sameName && km <= 1 && (capacity === null || capacity >= 0.3)) return describe(r, f, "ok", "nombre y posición");
    if (sameName && km <= 3 && (capacity === null || capacity >= 0.5)) return describe(r, f, "ok", "nombre y posición");
    if (sameName && sameSize) return describe(r, f, "ok", "nombre y capacidad");
    if (sameSize && km <= 1 && names >= 0.25) return describe(r, f, "ok", "capacidad y posición");
    if (sameName && km <= 1) return describe(r, f, "dudoso", "mismo nombre y sitio, pero otra capacidad");
    if ((sameName && (capacity === null || capacity >= 0.3)) || (sameSize && km <= 3)) {
      return describe(r, f, "dudoso", sameName ? "mismo nombre, pero lejos o de otro tamaño" : "otro nombre, pero misma capacidad y cerca");
    }
    return describe(r, f, "sin", "el más parecido no convence");
  });

  // Dos embalses del boletín con el mismo polígono: hay que mirarlo.
  const used = new Map();
  for (const row of rows) if (row.status !== "sin") used.set(row.code, (used.get(row.code) ?? 0) + 1);
  for (const row of rows) {
    if (row.status === "ok" && used.get(row.code) > 1 && row.reason !== "a mano") {
      row.status = "dudoso";
      row.reason = "comparte polígono con otro embalse del boletín";
    }
  }
  return rows;
}

// --- Dibujo ----------------------------------------------------------------

/**
 * La silueta lista para la web, en un dibujo de SIZE unidades por el lado mayor
 * con el norte arriba.
 *
 * @param rings     anillos del polígono en [lon, lat]
 * @param dam       [lon, lat] del embalse en el boletín (la presa)
 * @returns { w, h, km, d, dam, r }:
 *   w, h  ancho y alto del dibujo
 *   km    km que mide el lado mayor
 *   d     trazo SVG (M, l, z; enteros; relleno par-impar)
 *   dam   la presa en el dibujo
 *   r     radios desde la presa que cubren el 0, 5, 10… 100 % de la superficie
 */
export function silhouette(rings, [damLon, damLat]) {
  const project = projector(damLon, damLat);
  const flat = rings.map((ring) => ring.map(project));
  const areas = flat.map((ring) => Math.abs(ringArea(ring)));
  const biggest = Math.max(...areas);
  let kept = flat.filter((_, i) => areas[i] >= biggest * MIN_RING);

  const bounds = (list) => {
    const xs = list.flat().map((p) => p[0]);
    const ys = list.flat().map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  let [minX, minY, maxX, maxY] = bounds(kept);
  const span = Math.max(maxX - minX, maxY - minY);
  kept = kept.map((ring) => simplify(ring, span * TOLERANCE)).filter((ring) => ring.length >= 3);
  [minX, minY, maxX, maxY] = bounds(kept);
  const km = Math.max(maxX - minX, maxY - minY);
  const scale = SIZE / km;
  const toDrawing = ([x, y]) => [Math.round((x - minX) * scale), Math.round((maxY - y) * scale)];

  const drawn = kept
    .map((ring) => ring.map(toDrawing).filter((p, i, all) => i === 0 || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]))
    .filter((ring) => ring.length >= 3);
  const d = drawn
    .map((ring) => {
      const steps = ring.slice(1).map((p, i) => [p[0] - ring[i][0], p[1] - ring[i][1]]);
      return `M${ring[0][0]} ${ring[0][1]}l${steps.map(([dx, dy]) => `${dx} ${dy}`).join(" ")}z`;
    })
    .join("")
    .replace(/ -/g, "-");

  const damPoint = toDrawing([0, 0]);
  return {
    w: Math.round((maxX - minX) * scale),
    h: Math.round((maxY - minY) * scale),
    km: round(km, 2),
    d,
    dam: damPoint,
    r: coverageRadii(drawn, damPoint),
  };
}

/**
 * Cuánto hay que alejarse de la presa para cubrir cada 5 % de la superficie.
 * Al vaciarse, un embalse se retira hacia la presa: las colas se secan antes.
 */
export function coverageRadii(rings, [cx, cy]) {
  const w = Math.max(...rings.flat().map((p) => p[0]));
  const h = Math.max(...rings.flat().map((p) => p[1]));
  const cell = Math.max(w, h) / GRID;
  const distances = [];
  // Fila a fila: los cruces con los bordes dicen qué celdas quedan dentro (par-impar).
  for (let y = cell / 2; y < h; y += cell) {
    const xs = [];
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y) xs.push(xi + ((y - yi) * (xj - xi)) / (yj - yi));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = (Math.ceil(xs[k] / cell - 0.5) + 0.5) * cell; x < xs[k + 1]; x += cell) {
        distances.push(Math.hypot(x - cx, y - cy));
      }
    }
  }
  distances.sort((a, b) => a - b);
  if (!distances.length) return [];
  return Array.from({ length: STEPS + 1 }, (_, k) => {
    if (k === 0) return Math.floor(distances[0]);
    if (k === STEPS) return Math.ceil(distances.at(-1) + cell);
    return Math.round(distances[Math.min(distances.length - 1, Math.floor((k / STEPS) * distances.length))]);
  });
}

/** El fichero de la web: una entrada por embalse con silueta, por orden de slug. */
export function serialize(source, rows) {
  const entries = rows
    .filter((row) => row.status !== "sin")
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((row) => `    ${JSON.stringify(row.slug)}: ${JSON.stringify({ code: row.code, ...row.shape })}`);
  return `{\n  "source": ${JSON.stringify(source)},\n  "shapes": {\n${entries.join(",\n")}\n  }\n}\n`;
}
