import provinces from "@/data/provinciasEmbalses.json";

/**
 * How some reservoirs are called besides the name of the bulletin, which
 * abbreviates («Sta Uxia»), inverts («Loteta (La)») or doesn't use the name
 * that people search for («Castro de las Cogotas» for «Las Cogotas»). By slug.
 *
 * Few and checked: each one says where it comes from. «Inventario» is the
 * Inventario de Presas y Embalses del MITECO (see scripts/generar-siluetas.mjs),
 * «Search Console» what people searched to find the page.
 */
interface OtherNames {
  /** The name in full, to write it in a sentence. */
  name?: string;
  /** «del Ebro», when «de» + name doesn't read well. */
  of?: string;
  /** Other names it is known by, which the page mentions. */
  aka?: string[];
  /** Address that sends to the page with a 301 (see public/_redirects). */
  alias?: string;
}

export const RESERVOIR_NAMES: Record<string, OtherNames> = {
  // Inventario: CASTRO DE LAS COGOTAS. Search Console: «embalse de las cogotas».
  "castro-de-las-cogotas": { aka: ["Las Cogotas"], alias: "las-cogotas" },
  // Inventario: presa de PEDREZUELA, en el río Guadalix; el Canal de Isabel II lo llama así.
  "vellon-el-pedrezuela": { name: "Pedrezuela", aka: ["El Vellón"], alias: "pedrezuela" },
  // Inventario: presas de PORMA y JUAN BENET, en el río Porma.
  "porma-juan-benet": { name: "Porma", of: "del Porma", aka: ["Juan Benet"], alias: "porma" },
  // Inventario: LOTETA, LA.
  "loteta-la": { name: "La Loteta", alias: "la-loteta" },
  // Inventario: PARRAS, LAS.
  "parras-las": { name: "Las Parras" },
  // Inventario: NUESTRA SEÑORA DEL AGAVANZAL.
  "n-s-de-agavanzal": { name: "Nuestra Señora del Agavanzal", aka: ["Agavanzal"] },
  // Inventario: SANTA EUGENIA (Santa Uxía, en gallego).
  "sta-uxia": { name: "Santa Uxía", aka: ["Santa Eugenia"] },
  // Inventario: SAN ESTEBAN, en el Sil (Santo Estevo, en gallego).
  "san-estevo": { name: "San Estevo", aka: ["Santo Estevo", "San Esteban"] },
  // Inventario: PUERTO DE VALLEHERMOSO.
  "pto-vallehermoso": { name: "Puerto de Vallehermoso" },
  // Inventario: TALARN. Es el pantano de Sant Antoni, junto a Tremp.
  "tremp-o-talarn": { name: "Talarn", aka: ["Sant Antoni", "Tremp"] },
  // Inventario: ESTANCA ALCAÑIZ.
  "alcaniz-estanca": { name: "La Estanca de Alcañiz" },
  // Inventario: AZNALCOLLAR.
  "agrio-aznalcollar": { name: "Agrio (Aznalcóllar)" },
  borbollon: { name: "Borbollón" },
  "torrejon-tajo-tietar": { name: "Torrejón (Tajo y Tiétar)" },
  // El embalse del Ebro, entre Cantabria y Burgos; el nombre es el del río.
  ebro: { of: "del Ebro" },
  // Wikipedia («Embalse de Mequinenza»): el «Mar de Aragón».
  mequinenza: { aka: ["Mar de Aragón"] },
  // Riba-roja d'Ebre, en catalán.
  ribarroja: { aka: ["Riba-roja"] },
  // Wikipedia («Embalse de Ricobayo»): también embalse del Esla, su río.
  ricobayo: { aka: ["Esla"] },
  // Wikipedia («Embalse de García de Sola»): también de Puerto Peña.
  "garcia-de-sola": { aka: ["Puerto Peña"] },
  // Wikipedia («Embalse de Alcántara»): su presa es la de José María de Oriol.
  alcantara: { aka: ["José María de Oriol"] },
  // Wikipedia («Embalse del Tranco de Beas»): el pantano del Tranco.
  "tranco-de-beas": { aka: ["El Tranco"] },
  // Wikipedia («Embalse de Barrios de Luna»): el pantano de Luna.
  "barrios-de-luna": { aka: ["Luna"] },
};

/** The name to write in a sentence: «La Loteta» for «Loteta (La)». */
export function displayName(slug: string, name: string): string {
  return RESERVOIR_NAMES[slug]?.name ?? name;
}

/** Other names it is known by. */
export function otherNames(slug: string): string[] {
  return RESERVOIR_NAMES[slug]?.aka ?? [];
}

/** The addresses that redirect to a reservoir page, as [alias, slug]. */
export function reservoirAliases(): [alias: string, slug: string][] {
  return Object.entries(RESERVOIR_NAMES).flatMap(([slug, { alias }]) => (alias ? [[alias, slug]] : []));
}

/** The lines of public/_redirects that send each alias to its page. */
export function aliasRedirects(): string[] {
  return reservoirAliases().map(([alias, slug]) => `/embalses/${alias}  /embalses/${slug}  301`);
}

/** The province, or provinces, where the reservoir is, by the inventory. */
export function reservoirProvinces(slug: string): string[] {
  return (provinces.provinces as Record<string, string[]>)[slug] ?? [];
}

/** «y» or «o» before the last of a list: «Huesca e Ibiza», «Talarn u Ordino». */
export function conjunction(last: string, and: "y" | "o" = "y"): string {
  return and === "y" ? (/^h?i[^aeiouáéíóú]/i.test(last) ? "e" : "y") : /^h?[oó]/i.test(last) ? "u" : "o";
}

/** «Cádiz», «Huesca y Zaragoza», «Badajoz, Cáceres, Ciudad Real y Toledo». */
export function listText(items: string[], and: "y" | "o" = "y"): string {
  if (items.length < 2) return items.join("");
  const last = items.at(-1)!;
  return `${items.slice(0, -1).join(", ")} ${conjunction(last, and)} ${last}`;
}
