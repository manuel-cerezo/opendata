export interface SourceLink {
  name: string;
  url: string;
  description?: string;
}

export interface SourceGroup {
  title: string;
  links: SourceLink[];
}

const boe = (id: string) => `https://www.boe.es/buscar/doc.php?id=${id}`;

/** Where the data of elecciones.manuelcerezo.com comes from (see its /fuentes page). */
export const ELECTION_SOURCES: SourceGroup[] = [
  {
    title: "Resultados",
    links: [
      {
        name: "Infoelectoral",
        url: "https://infoelectoral.interior.gob.es/es/elecciones-celebradas/area-de-descargas/",
        description: "Ministerio del Interior. Descargas por municipio y por mesa.",
      },
      {
        name: "Junta Electoral Central",
        url: "https://www.juntaelectoralcentral.es/",
        description: "Resultados oficiales y voto de los residentes en el extranjero.",
      },
    ],
  },
  {
    title: "Resultados oficiales en el BOE",
    links: [
      { name: "Julio de 2023", url: boe("BOE-A-2023-18907") },
      { name: "Noviembre de 2019", url: boe("BOE-A-2019-17344") },
      { name: "Abril de 2019", url: boe("BOE-A-2019-8070") },
      { name: "Junio de 2016", url: boe("BOE-A-2016-7133") },
      { name: "Diciembre de 2015", url: boe("BOE-A-2016-867") },
      { name: "Noviembre de 2011", url: boe("BOE-A-2011-19391") },
      { name: "Marzo de 2008", url: boe("BOE-A-2008-6851") },
      { name: "Marzo de 2004", url: boe("BOE-A-2004-8358") },
      { name: "Marzo de 2000", url: boe("BOE-A-2000-6480") },
      { name: "Marzo de 1996", url: boe("BOE-A-1996-7025") },
    ],
  },
  {
    title: "Candidaturas de noviembre de 2026",
    links: [
      { name: "Candidaturas proclamadas", url: boe("BOE-A-2026-23103") },
      { name: "Corrección de errores", url: boe("BOE-A-2026-23383") },
    ],
  },
  {
    title: "Municipios y mapas",
    links: [
      {
        name: "Instituto Nacional de Estadística",
        url: "https://www.ine.es/",
        description: "Códigos de municipio y provincia.",
      },
      {
        name: "Instituto Geográfico Nacional",
        url: "https://www.ign.es/atom/dataset_feeds/lin_lim_mun.es.xml",
        description: "Límites municipales para dibujar los mapas.",
      },
    ],
  },
];
