// Los anuncios para jóvenes del CIPAJ (hoy Info Joven Zaragoza), de los datos
// abiertos del Ayuntamiento de Zaragoza (public/data/cipaj.json, npm run cipaj).
// Es la única ficha del catálogo con página propia: la que llega desde Google (OD-77).

/** Lo que escribe scripts/actualizar-cipaj.mjs. */
export interface CipajData {
  /** Día de la última comprobación, YYYY-MM-DD. */
  checked: string;
  source: { name: string; url: string };
  /** Cuántos anuncios dice tener el servicio. */
  total: number;
  types: { id: number; title: string }[];
  /** Los más recientes, sin teléfonos ni correos. */
  ads: CipajAd[];
}

export interface CipajAd {
  id: string;
  title: string;
  text: string;
  /** Id de su tipo en `types`. */
  type: number;
  /** YYYY-MM-DD */
  date: string;
}

/** La ficha del catálogo que ocupa esta página. */
export const CIPAJ_ID = "l01502973-anuncios-para-jovenes-del-cipaj";
export const CIPAJ_PATH = `datasets/${CIPAJ_ID}`;
/**
 * Dónde escribe la página el prerender: public/_redirects reescribe ahí CIPAJ_PATH,
 * porque el resto de fichas se sirven con shell.html.
 */
export const CIPAJ_FILE = "anuncios-cipaj";

const PORTAL = "https://www.zaragoza.es/sede/portal/juventud";
/** La web oficial del CIPAJ, que hoy se llama Info Joven. */
export const INFO_JOVEN_URL = `${PORTAL}/info-joven/`;
export const CIPAJ_CATALOG_URL = "https://www.zaragoza.es/web/espacio-de-datos/servicio/catalogo/262";
export const CIPAJ_LICENSE_URL = "https://www.zaragoza.es/sede/portal/aviso-legal#condiciones";

/** Adónde ir mientras el servicio no publique anuncios. Todas comprobadas el 17/12/2026. */
export const CIPAJ_LINKS = [
  {
    name: "Info Joven Zaragoza",
    url: INFO_JOVEN_URL,
    description: "La web oficial del antiguo CIPAJ: información, asesorías y cita previa.",
  },
  {
    name: "Pregunta a Info Joven",
    url: `${PORTAL}/info-joven/preguntanos`,
    description: "Para saber si se pueden poner o consultar anuncios y cómo.",
  },
  {
    name: "Formación y empleo para jóvenes",
    url: `${PORTAL}/formacion-empleo/`,
    description: "Cursos, ofertas y recursos para buscar trabajo del Servicio de Juventud.",
  },
  {
    name: "Vivienda para jóvenes",
    url: `${PORTAL}/vivienda/`,
    description: "Ayudas al alquiler y recursos para emanciparse.",
  },
  {
    name: "Convocatorias abiertas de Info Joven",
    url: `${PORTAL}/info-joven/servicio/convocatoria/list?vigencia=vigentes`,
    description: "Becas, premios, cursos y voluntariado con el plazo abierto.",
  },
  {
    name: "Condiciones de los anuncios de Info Joven",
    url: "https://www.zaragoza.es/sede/servicio/normativa/11783",
    description: "Las normas del servicio de anuncios gratuitos.",
  },
];

/** Las pestañas: oferta y demanda de cada cosa, juntas. */
export const CIPAJ_GROUPS = [
  { slug: "empleo", name: "Empleo", match: /^empleo/i },
  { slug: "clases", name: "Clases particulares", match: /^clases/i },
  { slug: "alojamiento", name: "Alojamiento", match: /^alojamiento/i },
  { slug: "practicas", name: "Prácticas", match: /^pr[aá]cticas/i },
  { slug: "compraventa", name: "Compraventa", match: /^compra/i },
  { slug: "voluntariado", name: "Voluntariado", match: /^voluntariado/i },
  { slug: "otros", name: "Otros", match: /./ },
] as const;

export type CipajGroup = (typeof CIPAJ_GROUPS)[number]["slug"];

/** La pestaña de un tipo de anuncio. */
export function groupOf(typeTitle: string): CipajGroup {
  return CIPAJ_GROUPS.find((g) => g.match.test(typeTitle.trim()))!.slug;
}

/** «Clases Particulares (oferta)» → «Clases particulares (oferta)». */
export const typeLabel = (title: string) => title.charAt(0) + title.slice(1).toLowerCase();

/** Los anuncios de cada pestaña, con las vacías fuera. */
export function adsByGroup({ ads, types }: Pick<CipajData, "ads" | "types">) {
  const titles = new Map(types.map((t) => [t.id, t.title]));
  return CIPAJ_GROUPS.map((group) => ({
    ...group,
    ads: ads.filter((ad) => groupOf(titles.get(ad.type) ?? "") === group.slug),
  })).filter((group) => group.ads.length > 0);
}

/** «2026-12-17» → «17/12». */
export const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

const longFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** «2026-12-17» → «17 de diciembre de 2026». */
export const longDate = (iso: string) => longFormat.format(new Date(`${iso}T00:00:00Z`));

/** Lo que recogía el servicio, según sus tipos de anuncio. */
export const CIPAJ_TOPICS = "empleo, clases particulares, alojamiento, prácticas en empresas, compraventa y voluntariado";

/** El título, para Google: lo que se busca («cipaj anuncios») y la fecha. */
export function cipajTitle({ checked, total }: Pick<CipajData, "checked" | "total">): string {
  return total > 0
    ? `Anuncios del CIPAJ Zaragoza: empleo, clases y más (${shortDate(checked)})`
    : `Anuncios del CIPAJ Zaragoza (Info Joven), a ${shortDate(checked)}`;
}

/** La descripción, de 160 caracteres como mucho y sin prometer lo que no hay. */
export function cipajDescription({ checked, total }: Pick<CipajData, "checked" | "total">): string {
  const date = `${shortDate(checked)}/${checked.slice(0, 4)}`;
  return total > 0
    ? `${total === 1 ? "1 anuncio" : `${total.toLocaleString("es-ES")} anuncios`} del CIPAJ (Info Joven Zaragoza) el ${date}: empleo, clases particulares, pisos… Desde los datos abiertos del Ayuntamiento.`
    : `El CIPAJ, hoy Info Joven, no publica anuncios en los datos abiertos de Zaragoza el ${date}. Dónde buscar empleo, clases particulares o piso.`;
}
