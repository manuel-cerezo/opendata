// Lógica pura de scripts/generar-fuentes.mjs: qué caras se sirven, con qué
// caracteres y el CSS que las declara.

// Commit fijo del repositorio google/fonts, para que el resultado no cambie
// entre ejecuciones. VT323 tiene la licencia SIL Open Font License 1.1.
export const GOOGLE_FONTS_COMMIT = "97b86ff6f36da243cc5de16185f9e82eebec2970";

// Solo las caras propias de la web. El texto y los titulares van en Geist, que
// trae Savia (@manuel-cerezo/savia/fonts.css); aquí queda VT323, el teletexto.
// Una cara variable se recorta con `axes` (p. ej. { wght: 500 }).
export const FACES = [{ family: "VT323", file: "vt323-400", source: "ofl/vt323/VT323-Regular.ttf", weight: 400 }];

// Las licencias, una por familia, junto a los ficheros.
export const LICENSES = [{ family: "VT323", source: "ofl/vt323/OFL.txt" }];

// El subconjunto «latin» de Google Fonts, el mismo que se servía: castellano,
// catalán, gallego y euskera caben en él, con «», ª, º, ², ³, ·, ×, −, – y €.
export const TEXT_RANGES = [
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x131, 0x131],
  [0x152, 0x153],
  [0x2bb, 0x2bc],
  [0x2c6, 0x2c6],
  [0x2da, 0x2da],
  [0x2dc, 0x2dc],
  [0x304, 0x304],
  [0x308, 0x308],
  [0x329, 0x329],
  [0x2000, 0x206f],
  [0x20ac, 0x20ac],
  [0x2122, 0x2122],
  [0x2212, 0x2212],
  [0x2215, 0x2215],
  [0xfeff, 0xfeff],
  [0xfffd, 0xfffd],
];

// Las flechas (→ ↕ ↺), los triángulos del teletexto (▲▼) y el punto de las
// leyendas (●). Hoy VT323 no los dibuja, así que salen de la fuente del
// sistema, como antes; se piden por si una versión futura los trae. La fuente
// de reserva ajustada no los cubre (ver unicodeRange), para que no los encoja
// el size-adjust.
export const SYMBOL_RANGES = [
  [0x2190, 0x2195],
  [0x21ba, 0x21ba],
  [0x25b2, 0x25b2],
  [0x25bc, 0x25bc],
  [0x25cf, 0x25cf],
];

export const RANGES = [...TEXT_RANGES, ...SYMBOL_RANGES];

/** Los rangos en la sintaxis de unicode-range: «U+20-7E, U+A0-FF, …». */
export function unicodeRange(ranges = TEXT_RANGES) {
  const hex = (c) => c.toString(16).toUpperCase();
  return ranges.map(([from, to]) => (from === to ? `U+${hex(from)}` : `U+${hex(from)}-${hex(to)}`)).join(", ");
}

/** Todos los caracteres de RANGES, en una cadena para el subsetter. */
export function subsetText(ranges = RANGES) {
  let text = "";
  for (const [from, to] of ranges) {
    for (let c = from; c <= to; c++) text += String.fromCodePoint(c);
  }
  return text;
}

/** URL de un fichero del repositorio google/fonts en el commit fijado. */
export function sourceUrl(path, commit = GOOGLE_FONTS_COMMIT) {
  return `https://raw.githubusercontent.com/google/fonts/${commit}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** Las reglas @font-face de las caras propias, con rutas relativas a src/. */
export function fontFaceCss(faces = FACES) {
  return faces
    .map((f) =>
      [
        "@font-face {",
        `  font-family: "${f.family}";`,
        `  font-style: ${f.style ?? "normal"};`,
        `  font-weight: ${f.weight};`,
        "  font-display: swap;",
        `  src: url("./assets/fonts/${f.file}.woff2") format("woff2");`,
        "}",
      ].join("\n"),
    )
    .join("\n\n");
}

/** La hoja completa: aviso de fichero generado, caras propias y reservas ajustadas. */
export function stylesheet(fallbackCss, faces = FACES) {
  return [
    "/* Generado por `npm run fuentes` (scripts/generar-fuentes.mjs). No editar a mano. */",
    "",
    fontFaceCss(faces),
    "",
    "/* Fuentes de reserva con las métricas de las propias (capsize): mientras",
    "   llegan los woff2, el texto ocupa casi lo mismo y no salta al cambiar. */",
    fallbackCss.trim(),
    "",
  ].join("\n");
}
