// Lógica pura de los anuncios del CIPAJ (hoy Info Joven), del servicio de datos
// abiertos del Ayuntamiento de Zaragoza. La descarga está en actualizar-cipaj.mjs.

export const API = "https://www.zaragoza.es/sede/servicio/anuncio-juventud";

/**
 * Solo los campos que se muestran: el servicio también tiene contacto, teléfono,
 * móvil, fax y correo de quien pone el anuncio, y no se descargan.
 */
const FIELDS = "id,title,description,creationDate,tipo";

/** El servicio da como mucho 500 anuncios por petición. */
export const adsUrl = (start = 0) => `${API}.json?start=${start}&rows=500&fl=${FIELDS}`;
export const typesUrl = () => `${API}/tipo.json?rows=50`;

/** Cuántos anuncios se guardan, los más recientes. */
export const MAX_ADS = 300;
/** Lo que se enseña del texto de cada anuncio; el resto, en el original. */
export const MAX_TEXT = 280;
/** Si nada cambia, el fichero se rehace como mucho una vez por semana, para la fecha de la comprobación. */
export const RECHECK_DAYS = 7;

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", iexcl: "¡", iquest: "¿", ordf: "ª", ordm: "º", euro: "€", deg: "°", middot: "·", hellip: "…", ndash: "–", mdash: "—", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’" };
/** Las letras con tilde y diéresis: «&eacute;», «&Ntilde;», «&uuml;». */
const MARKS = { acute: "\u0301", grave: "\u0300", tilde: "\u0303", uml: "\u0308", circ: "\u0302", cedil: "\u0327" };

/** Texto plano, sin etiquetas ni entidades. */
export function plainText(html) {
  return String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (match, code) => {
      if (code[0] !== "#") {
        const accented = /^([a-z])(acute|grave|tilde|uml|circ|cedil)$/i.exec(code);
        if (accented) return (accented[1] + MARKS[accented[2]]).normalize("NFC");
        return ENTITIES[code] ?? ENTITIES[code.toLowerCase()] ?? match;
      }
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Quita correos, teléfonos y enlaces del texto: quien quiera responder lo hace
 * desde el anuncio original, y aquí no se replican datos personales.
 */
export function withoutContacts(text) {
  return text
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ")
    .replace(/\b(https?:\/\/|www\.)\S+/gi, " ")
    // Nueve cifras españolas, con o sin prefijo y separadas o no por espacios, puntos o guiones.
    .replace(/(\+|00)?\s?(34[\s.-]?)?\b[6789](?:[\s.-]?\d){8}\b/g, " ")
    // Las etiquetas que se han quedado sin dato: «Teléfono:», «Email:».
    .replace(/(tel[ée]fono|tlf|tfno|m[óo]vil|whatsapp|e-?mail|correo)s?\s*:/gi, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/([,.;:])(\s*[,.;:])+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Corta por una palabra y añade «…». */
export function shorten(text, max = MAX_TEXT) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

/** «2026-12-03T10:15:00» y similares → «2026-12-03». */
export function isoDay(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value);
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const time = Date.parse(text);
  return Number.isNaN(time) ? null : new Date(time).toISOString().slice(0, 10);
}

/** Los tipos de anuncio (empleo, clases particulares…), en oferta y demanda. */
export function parseTypes(body) {
  if (!Array.isArray(body?.result)) throw new Error("El servicio no ha devuelto los tipos de anuncio");
  return body.result
    .filter((t) => Number.isInteger(t?.id) && typeof t.title === "string")
    .map((t) => ({ id: t.id, title: t.title.trim() }))
    .sort((a, b) => a.id - b.id);
}

/** Una página de anuncios: el total que dice el servicio y los que trae. */
export function parseAdsPage(body) {
  if (!Number.isInteger(body?.totalCount)) throw new Error("El servicio no ha devuelto el número de anuncios");
  return { total: body.totalCount, result: Array.isArray(body.result) ? body.result : [] };
}

/** Un anuncio, solo con lo que se muestra; null si le falta algo. */
export function toAd(raw) {
  const id = raw?.id;
  const type = raw?.tipo?.id;
  const date = isoDay(raw?.creationDate);
  const title = shorten(withoutContacts(plainText(raw?.title)), 120);
  if (id == null || !Number.isInteger(type) || !date || !title) return null;
  return { id: String(id), title, text: shorten(withoutContacts(plainText(raw.description))), type, date };
}

/** Lo que se guarda en public/data/cipaj.json. */
export function buildSnapshot({ checked, types, total, rawAds }) {
  const ads = rawAds
    .map(toAd)
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id, "es", { numeric: true }))
    .slice(0, MAX_ADS);
  return { checked, source: { name: "Ayuntamiento de Zaragoza", url: API }, total, types, ads };
}

/** Algo que impide publicar el fichero; null si está bien. */
export function findProblem(snapshot) {
  if (snapshot.types.length < 5) return `solo hay ${snapshot.types.length} tipos de anuncio`;
  const known = new Set(snapshot.types.map((t) => t.id));
  const unknown = snapshot.ads.filter((ad) => !known.has(ad.type));
  if (unknown.length) return `${unknown.length} anuncios son de un tipo que no está en la lista`;
  if (snapshot.total > 0 && snapshot.ads.length === 0) return `el servicio dice que hay ${snapshot.total} anuncios, pero no trae ninguno legible`;
  return null;
}

export const serialize = (snapshot) => `${JSON.stringify(snapshot, null, 2)}\n`;

const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * Si hay que escribir el fichero: cuando cambian los anuncios o los tipos, o
 * cuando la última comprobación tiene ya una semana (la página dice su fecha).
 * Así la acción diaria no hace un commit al día si nada cambia.
 */
export function shouldWrite(snapshot, previousText) {
  if (!previousText) return true;
  let previous;
  try {
    previous = JSON.parse(previousText);
  } catch {
    return true;
  }
  if (serialize({ ...snapshot, checked: previous.checked }) !== previousText) return true;
  return !previous.checked || daysBetween(previous.checked, snapshot.checked) >= RECHECK_DAYS;
}
