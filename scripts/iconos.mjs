// Lógica pura de los iconos del sitio (scripts/generar-iconos.mjs).

/** Los PNG que se publican, por tamaño en píxeles. Google pide múltiplos de 48. */
export const PNG_SIZES = [48, 96, 192, 512];
/** Los tamaños que van dentro de favicon.ico. */
export const ICO_SIZES = [16, 32, 48];
/** El icono de iOS, que no admite transparencia. */
export const APPLE_SIZE = 180;

export const pngName = (size) => `favicon-${size}.png`;

/** Lee el ancho y el alto de la cabecera de un PNG. */
export function pngSize(png) {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.length < 24 || signature.some((byte, i) => png[i] !== byte)) throw new Error("No es un PNG");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/**
 * Junta varios PNG cuadrados en un .ico. Desde Windows Vista el formato admite
 * PNG dentro, y así lo leen los navegadores y los buscadores.
 */
export function ico(pngs) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reservado
  header.writeUInt16LE(1, 2); // 1 = icono
  header.writeUInt16LE(pngs.length, 4);

  let offset = header.length + 16 * pngs.length;
  const entries = pngs.map((png) => {
    const { width, height } = pngSize(png);
    if (width !== height || width > 256) throw new Error(`Tamaño no válido para un .ico: ${width} × ${height}`);
    const entry = Buffer.alloc(16);
    entry.writeUInt8(width % 256, 0); // 0 quiere decir 256
    entry.writeUInt8(height % 256, 1);
    entry.writeUInt8(0, 2); // sin paleta
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4); // planos
    entry.writeUInt16LE(32, 6); // bits por píxel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += png.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...pngs]);
}

/** El manifiesto web: nombre, colores del tema e iconos. */
export function manifest({ background }) {
  return {
    name: "OpenData",
    short_name: "OpenData",
    description: "Cuánta agua hay en cada embalse, el paro por provincias y los indicadores del INE, en un mapa.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "browser",
    theme_color: background,
    background_color: background,
    icons: [
      ...PNG_SIZES.filter((size) => size >= 192).map((size) => ({
        src: `/${pngName(size)}`,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose: "any",
      })),
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
