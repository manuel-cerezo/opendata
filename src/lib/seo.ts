import type { ReservoirSnapshot } from "./api/embalses";
import { basinPath, groupByBasin, ofBasin } from "./embalses";
import { ISLAND_ZONES, islandPath, islandTitle } from "./islands";

export const SITE_URL = "https://opendata.manuelcerezo.com";

interface Crumb {
  name: string;
  /** Without the leading slash. */
  path: string;
}

const breadcrumb = (crumbs: Crumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map(({ name, path }, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: `${SITE_URL}/${path}`,
  })),
});

const dataset = ({ date, history }: ReservoirSnapshot) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Nivel de los embalses de España",
  description:
    "Agua embalsada y capacidad, en hm³, de cada embalse peninsular de más de 5 hm³, con su variación semanal, el dato de hace un año y la media de los últimos diez. Se actualiza cada semana con el boletín hidrológico del Ministerio.",
  url: `${SITE_URL}/embalses`,
  keywords: ["embalses", "pantanos", "agua embalsada", "sequía", "cuencas hidrográficas", "España"],
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: date,
  temporalCoverage: `${history[0][0]}/${date}`,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: {
    "@type": "Organization",
    name: "Ministerio para la Transición Ecológica y el Reto Demográfico",
    url: "https://www.miteco.gob.es/",
  },
  isBasedOn:
    "https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html",
  distribution: {
    "@type": "DataDownload",
    encodingFormat: "application/json",
    contentUrl: `${SITE_URL}/data/embalses.json`,
  },
});

/** What the page is about, for search engines (JSON-LD). */
export function structuredData(path: string, snapshot: ReservoirSnapshot): object[] {
  if (path === "") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "OpenData",
        alternateName: ["OpenData España", "opendata.manuelcerezo.com"],
        url: `${SITE_URL}/`,
        inLanguage: "es",
      },
    ];
  }
  if (path === "embalses") return [dataset(snapshot)];

  const home: Crumb = { name: "Embalses de España", path: "embalses" };
  const basinCrumb = (name: string): Crumb => ({
    name: `Embalses ${ofBasin(name)}`,
    path: basinPath(name).slice(1),
  });
  const basin = groupByBasin(snapshot.reservoirs).find((b) => basinPath(b.name) === `/${path}`);
  if (basin) return [breadcrumb([home, basinCrumb(basin.name)])];
  const island = ISLAND_ZONES.find((zone) => islandPath(zone) === `/${path}`);
  if (island) return [breadcrumb([home, { name: islandTitle(island), path }])];
  const reservoir = snapshot.reservoirs.find((r) => `embalses/${r.slug}` === path);
  if (reservoir) return [breadcrumb([home, basinCrumb(reservoir.basin), { name: reservoir.name, path }])];
  return [];
}

/** Pages of the teletext that repeat what is elsewhere. */
const isRepeated = (path: string) => /^embalses\/teletexto\/(?!888)/.test(path);

export function sitemap(paths: string[], date: string): string {
  const urls = paths
    .filter((path) => !isRepeated(path))
    .map((path) => {
      const updated = path === "" || path.startsWith("embalses") ? `<lastmod>${date}</lastmod>` : "";
      return `  <url><loc>${SITE_URL}/${path}</loc>${updated}</url>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}
