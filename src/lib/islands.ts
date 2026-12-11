import { basinPath } from "./embalses";

/**
 * The river basin districts of the islands, Ceuta and Melilla. The weekly bulletin
 * only covers the Peninsula, so they are kept apart from its totals.
 */
export type IslandGroup = "canarias" | "baleares" | "ciudad";

export interface IslandZone {
  /** COD_DEMAR of the MITECO, as in src/data/spainMap.json. */
  code: string;
  name: string;
  /** "de Gran Canaria", "de las Islas Baleares"… */
  of: string;
  slug: string;
  group: IslandGroup;
  /** Where its water comes from, besides what all of them share. */
  water: string;
  /** Who publishes its reserves. */
  publisher: { name: string; url: string };
  /** A point on land, for the weather of the place. */
  place: { lon: number; lat: number };
}

export const ISLAND_GROUPS: Record<IslandGroup, string> = {
  canarias: "Canarias",
  baleares: "Baleares",
  ciudad: "Ciudad autónoma",
};

const GUADALQUIVIR = { name: "Confederación Hidrográfica del Guadalquivir", url: "https://www.chguadalquivir.es/" };

type Data = Omit<IslandZone, "slug" | "of"> & { of?: string };

const zone = (data: Data): IslandZone => ({ ...data, of: data.of ?? `de ${data.name}`, slug: basinPath(data.name).split("/").at(-1)! });

/** In the order of the list: Canarias from east to west, then Baleares, Ceuta and Melilla. */
export const ISLAND_ZONES: IslandZone[] = [
  zone({
    code: "123",
    name: "Lanzarote",
    group: "canarias",
    water:
      "Llueve muy poco y casi toda el agua que se bebe sale de desaladoras. En Lanzarote empezó a funcionar la primera desaladora de España, en 1964.",
    publisher: { name: "Consejo Insular de Aguas de Lanzarote", url: "https://aguaslanzarote.com/wps/" },
    place: { lon: -13.63, lat: 29.04 },
  }),
  zone({
    code: "122",
    name: "Fuerteventura",
    group: "canarias",
    water: "Llueve muy poco y casi toda el agua que se bebe sale de desaladoras.",
    publisher: { name: "Consejo Insular de Aguas de Fuerteventura", url: "https://www.aguasfuerteventura.com/" },
    place: { lon: -14.01, lat: 28.4 },
  }),
  zone({
    code: "121",
    name: "Gran Canaria",
    group: "canarias",
    water:
      "Es la isla de Canarias con más presas. Aun así, buena parte del agua que se bebe sale de desaladoras.",
    publisher: { name: "Consejo Insular de Aguas de Gran Canaria", url: "https://www.aguasgrancanaria.com/" },
    place: { lon: -15.6, lat: 27.96 },
  }),
  zone({
    code: "124",
    name: "Tenerife",
    group: "canarias",
    water:
      "La mayor parte del agua sale del subsuelo, por galerías y pozos. Se guarda en balsas, y también hay desaladoras.",
    publisher: { name: "Consejo Insular de Aguas de Tenerife", url: "https://www.aguastenerife.org/" },
    place: { lon: -16.55, lat: 28.3 },
  }),
  zone({
    code: "126",
    name: "La Gomera",
    group: "canarias",
    water:
      "El agua sale de pozos, galerías y manantiales, y se guarda en presas y balsas de los barrancos. La niebla que atrapa el bosque de Garajonay ayuda a recargar el acuífero.",
    publisher: { name: "Consejo Insular de Aguas de La Gomera", url: "https://aguasgomera.es/" },
    place: { lon: -17.22, lat: 28.1 },
  }),
  zone({
    code: "125",
    name: "La Palma",
    group: "canarias",
    water:
      "Es de las islas canarias con más agua. Sale sobre todo de galerías, pozos y manantiales, y se guarda en balsas, como la de Barlovento.",
    publisher: { name: "Consejo Insular de Aguas de La Palma", url: "https://lapalmaaguas.com/" },
    place: { lon: -17.86, lat: 28.68 },
  }),
  zone({
    code: "127",
    name: "El Hierro",
    group: "canarias",
    water: "Casi no hay agua en la superficie: sale de pozos y de desaladoras.",
    publisher: { name: "Consejo Insular de Aguas de El Hierro", url: "https://www.aguaselhierro.org/" },
    place: { lon: -17.98, lat: 27.76 },
  }),
  zone({
    code: "111",
    name: "Islas Baleares",
    of: "de las Islas Baleares",
    group: "baleares",
    water:
      "Mallorca tiene dos embalses en la sierra de Tramuntana, Cúber y Gorg Blau, que ayudan a abastecer Palma. El resto del agua sale sobre todo de los acuíferos y de las desaladoras.",
    publisher: {
      name: "Govern de les Illes Balears",
      url: "https://www.caib.es/sites/aigua/es/evolucion_de_las_reservas_hidricas_e_indice_de_sequia-22867",
    },
    place: { lon: 2.65, lat: 39.57 },
  }),
  zone({
    code: "150",
    name: "Ceuta",
    group: "ciudad",
    water:
      "Tiene dos pequeños embalses, el del Infierno y el del Renegado, y una desaladora para cuando no bastan.",
    publisher: GUADALQUIVIR,
    place: { lon: -5.32, lat: 35.89 },
  }),
  zone({
    code: "160",
    name: "Melilla",
    group: "ciudad",
    water: "El agua sale de los acuíferos, por pozos, y de una desaladora.",
    publisher: GUADALQUIVIR,
    place: { lon: -2.94, lat: 35.29 },
  }),
];

export const islandByCode = (code: string) => ISLAND_ZONES.find((z) => z.code === code);

export const islandBySlug = (slug: string | undefined) => ISLAND_ZONES.find((z) => z.slug === slug);

export const islandTitle = (zone: IslandZone) => `El agua ${zone.of}`;

export const islandSummary = (zone: IslandZone) =>
  `El boletín semanal de embalses del Ministerio solo cubre la península. Aquí está de dónde sale el agua ${zone.of} y quién publica sus reservas.`;

/** Its page: the same as a basin's, because it is one. */
export const islandPath = (zone: IslandZone) => basinPath(zone.name);
