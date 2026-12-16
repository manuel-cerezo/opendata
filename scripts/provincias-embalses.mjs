// Lógica pura de las provincias de los embalses (sin red), para poder probarla.
//
// La provincia sale del Inventario de Presas y Embalses del MITECO: la del
// polígono del embalse que ya casó la silueta (siluetas.json) y, si no tiene,
// la de la presa del inventario más cercana al punto del boletín.

/** Más lejos de esto, la presa del inventario no es la del embalse. */
export const MAX_DAM_KM = 3;

/** Las que el inventario escribe en dos lenguas con la forma castellana detrás. */
const SPANISH_SECOND = new Set(["Araba/Álava"]);

/** "Coruña, A" -> "A Coruña"; "Alicante/Alacant" -> "Alicante"; "Araba/Álava" -> "Álava". */
export function provinceName(raw) {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.includes("/")) {
    const [first, second] = name.split("/");
    return (SPANISH_SECOND.has(name) ? second : first).trim();
  }
  const inverted = name.match(/^(.+), (A|O|La|Las|Los|El|Illes)$/);
  return inverted ? `${inverted[2]} ${inverted[1]}` : name;
}

/** El campo PROVINCIA del inventario: una por línea cuando el embalse ocupa varias. */
export function provinceList(raw) {
  if (!raw) return [];
  const names = String(raw)
    .split(/[\n\r]+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(provinceName);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, "es"));
}

const KM_PER_DEG = 111.2;

/** Distancia aproximada entre dos puntos, en km: de sobra para unos pocos km. */
export function pointKm([lon1, lat1], [lon2, lat2]) {
  const x = (lon2 - lon1) * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  return Math.hypot(x, lat2 - lat1) * KM_PER_DEG;
}

/**
 * La provincia de cada embalse del boletín.
 * - shapes: las siluetas ({ slug: { code } }), con el código del embalse en el
 *   inventario (o varios, si el boletín suma dos).
 * - embalses: Map del código del embalse a su campo PROVINCIA.
 * - dams: las presas del inventario, { name, province, lon, lat }.
 */
export function reservoirProvinces(reservoirs, shapes, embalses, dams) {
  return reservoirs.map(({ slug, name, lon, lat }) => {
    const codes = [shapes[slug]?.code ?? []].flat();
    const fromShape = provinceList(codes.map((code) => embalses.get(code) ?? "").join("\n"));
    if (fromShape.length) return { slug, name, provinces: fromShape, from: "embalse" };

    let nearest = null;
    for (const dam of dams) {
      if (!dam.province) continue;
      const km = pointKm([lon, lat], [dam.lon, dam.lat]);
      if (km <= MAX_DAM_KM && (!nearest || km < nearest.km)) nearest = { ...dam, km };
    }
    if (nearest) {
      return {
        slug,
        name,
        provinces: provinceList(nearest.province),
        from: "presa",
        dam: nearest.name,
        km: Math.round(nearest.km * 10) / 10,
      };
    }
    return { slug, name, provinces: [], from: null };
  });
}

/** Un embalse por línea, por orden de slug, para que el diff se lea bien. */
export function serialize(source, rows) {
  const entries = rows
    .filter((row) => row.provinces.length)
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((row) => `    ${JSON.stringify(row.slug)}: ${JSON.stringify(row.provinces)}`);
  return `{\n  "source": ${JSON.stringify(source)},\n  "provinces": {\n${entries.join(",\n")}\n  }\n}\n`;
}
