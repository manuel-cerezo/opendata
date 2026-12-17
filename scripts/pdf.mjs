// Lee de un PDF lo que hace falta para sacar una tabla con celdas de colores: los
// textos con su posición y los rectángulos rellenos con su color. Usa pdf.js
// (pdfjs-dist), sin pintar nada.
//
// Las coordenadas van en puntos, con el origen arriba a la izquierda de la página
// (y crece hacia abajo), como se leen las tablas.
import { OPS, getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const FILLS = new Set([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);

const round = (value) => Math.round(value * 10) / 10;

/** a × b, con las matrices de PDF [a, b, c, d, e, f]. */
function multiply([a1, b1, c1, d1, e1, f1], [a2, b2, c2, d2, e2, f2]) {
  return [
    a1 * a2 + b1 * c2,
    a1 * b2 + b1 * d2,
    c1 * a2 + d1 * c2,
    c1 * b2 + d1 * d2,
    e1 * a2 + f1 * c2 + e2,
    e1 * b2 + f1 * d2 + f2,
  ];
}

const apply = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];

/** "#00c853" tal cual; los grises de pdf.js también llegan como RGB. */
const hex = (value) => (typeof value === "string" ? value.toLowerCase() : null);

/** Los rectángulos rellenos de una página, con el color de relleno de cada uno. */
function filledRects(operators, height) {
  const rects = [];
  const stack = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  let color = "#000000";
  const { fnArray, argsArray } = operators;
  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i];
    const args = argsArray[i];
    if (fn === OPS.save) stack.push({ ctm, color });
    else if (fn === OPS.restore) ({ ctm, color } = stack.pop() ?? { ctm, color });
    else if (fn === OPS.transform) ctm = multiply(args, ctm);
    else if (fn === OPS.paintFormXObjectBegin) {
      stack.push({ ctm, color });
      if (args[0]) ctm = multiply(args[0], ctm);
    } else if (fn === OPS.paintFormXObjectEnd) ({ ctm, color } = stack.pop() ?? { ctm, color });
    else if (fn === OPS.setFillRGBColor) color = hex(args[0]) ?? color;
    else if (fn === OPS.constructPath && FILLS.has(args[0])) {
      // [operación de pintado, trazos, [minX, minY, maxX, maxY]]
      const box = args[2];
      if (!box || box.length < 4) continue;
      const corners = [apply(ctm, box[0], box[1]), apply(ctm, box[2], box[3])];
      const xs = corners.map(([x]) => x);
      const ys = corners.map(([, y]) => y);
      rects.push({
        x0: round(Math.min(...xs)),
        x1: round(Math.max(...xs)),
        y0: round(height - Math.max(...ys)),
        y1: round(height - Math.min(...ys)),
        color,
      });
    }
  }
  return rects;
}

/**
 * Páginas del PDF: [{ texts: [{ str, x0, x1, y0, y1 }], rects: [{ x0, x1, y0, y1, color }] }].
 * Cada texto es un trozo tal como lo guarda el PDF (una palabra o varias).
 */
export async function readPdf(data) {
  const task = getDocument({ data, verbosity: 0, isEvalSupported: false, disableFontFace: true });
  const doc = await task.promise;
  const pages = [];
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const [, , , height] = page.view;
      const content = await page.getTextContent();
      const texts = content.items
        .filter((item) => "str" in item && item.str.trim())
        .map((item) => {
          const [, , , d, e, f] = item.transform;
          const size = item.height || Math.abs(d);
          return {
            str: item.str.trim(),
            x0: round(e),
            x1: round(e + item.width),
            y0: round(height - f - size),
            y1: round(height - f),
          };
        });
      pages.push({ texts, rects: filledRects(await page.getOperatorList(), height) });
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
  return pages;
}
