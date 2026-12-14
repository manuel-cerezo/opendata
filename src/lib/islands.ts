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
      "El abastecimiento depende del agua de mar desalada. Para regar también se aprovecha agua depurada y regenerada. Los recursos naturales son escasos: el llenado de un embalse no permite saber cuánta agua puede suministrar la isla.",
    publisher: { name: "Consejo Insular de Aguas de Lanzarote", url: "https://aguaslanzarote.com/wps/" },
    place: { lon: -13.63, lat: 29.04 },
  }),
  zone({
    code: "122",
    name: "Fuerteventura",
    group: "canarias",
    water:
      "El abastecimiento depende del agua de mar desalada. En la agricultura también se utiliza agua salobre de pozos, que necesita tratamiento para quitarle sales, y agua regenerada. El plan advierte de que la información sobre captaciones y producción privada es incompleta, por lo que no damos un reparto porcentual.",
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
      "Las galerías y los pozos son la base de las captaciones de agua. Las desaladoras de agua de mar y la regeneración de agua depurada completan los recursos. Las balsas pueden guardar agua traída desde esas captaciones: su llenado no representa por sí solo el agua disponible en el subsuelo.",
    publisher: { name: "Consejo Insular de Aguas de Tenerife", url: "https://www.aguastenerife.org/" },
    place: { lon: -16.55, lat: 28.3 },
  }),
  zone({
    code: "126",
    name: "La Gomera",
    group: "canarias",
    water:
      "El abastecimiento urbano procede de aguas subterráneas, captadas mediante sondeos y pozos. Para el riego también se aprovechan manantiales, galerías y el agua superficial guardada en presas. El plan recoge desalación para el turismo y el ocio en instalaciones propias; ese uso no describe la red de abastecimiento de los pueblos.",
    publisher: { name: "Consejo Insular de Aguas de La Gomera", url: "https://aguasgomera.es/" },
    place: { lon: -17.22, lat: 28.1 },
  }),
  zone({
    code: "125",
    name: "La Palma",
    group: "canarias",
    water:
      "El agua procede sobre todo del subsuelo, a través de galerías, pozos y manantiales, y también se captan aguas superficiales. Las balsas ayudan a almacenarla y repartirla. En los datos de 2022, tras la erupción del Tajogaite, el plan recoge además agua desalada de apoyo al riego: es una situación excepcional de ese año.",
    publisher: { name: "Consejo Insular de Aguas de La Palma", url: "https://lapalmaaguas.com/" },
    place: { lon: -17.86, lat: 28.68 },
  }),
  zone({
    code: "127",
    name: "El Hierro",
    group: "canarias",
    water:
      "Se combinan captaciones subterráneas, mediante pozos y galerías, con agua de mar desalada. El plan recoge desaladoras en El Cangrejo, El Golfo y La Restinga, que aportan agua para abastecimiento y riego. El aprovechamiento del agua superficial es muy pequeño; las balsas sirven para guardar y distribuir agua de otros orígenes.",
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
      "El abastecimiento depende de la desaladora de agua de mar. Los embalses del Infierno y del Renegado aportan recursos naturales como complemento, pero estos no bastan para cubrir la demanda. Por eso el porcentaje de llenado de esas presas no describe por sí solo la seguridad del suministro.",
    publisher: GUADALQUIVIR,
    place: { lon: -5.32, lat: 35.89 },
  }),
  zone({
    code: "160",
    name: "Melilla",
    group: "ciudad",
    water:
      "El abastecimiento combina agua de mar desalada y agua subterránea de pozos. El plan da prioridad a la desalación para reducir las extracciones y recuperar los acuíferos. La balsa de Las Adelfas almacena agua para el sistema de tratamiento y distribución; su llenado no mide lo que pueden aportar la desaladora y los pozos.",
    publisher: GUADALQUIVIR,
    place: { lon: -2.94, lat: 35.29 },
  }),
];

export const islandByCode = (code: string) => ISLAND_ZONES.find((z) => z.code === code);

export const islandBySlug = (slug: string | undefined) => ISLAND_ZONES.find((z) => z.slug === slug);

export const islandTitle = (zone: IslandZone) => `El agua ${zone.of}`;

/** Its title for search engines and link previews: what is searched first. */
export const islandSeoTitle = (zone: IslandZone) => `Embalses y agua ${zone.of}`;

export const islandSummary = (zone: IslandZone) =>
  `El boletín semanal de embalses del Ministerio solo cubre la península. Aquí está de dónde sale el agua ${zone.of} y quién publica sus reservas.`;

/** Its page: the same as a basin's, because it is one. */
export const islandPath = (zone: IslandZone) => basinPath(zone.name);
