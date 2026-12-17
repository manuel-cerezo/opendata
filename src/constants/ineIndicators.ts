import type { SeriesColor } from "@/components/charts/options";

export type IneTheme = "economia" | "empleo" | "demografia" | "vivienda" | "hipotecas";

export interface IneThemeMeta {
  key: IneTheme;
  label: string;
}

export const INE_THEMES: IneThemeMeta[] = [
  { key: "economia", label: "Economía" },
  { key: "empleo", label: "Empleo" },
  { key: "demografia", label: "Demografía" },
  { key: "vivienda", label: "Vivienda" },
  { key: "hipotecas", label: "Hipotecas" },
];

export interface IneSeriesRef {
  cod: string;
  label: string;
  color: SeriesColor;
}

/** A chart of the Indicators page, from the INE or the Banco de España. */
export interface SeriesIndicator {
  id: string;
  theme: IneTheme;
  title: string;
  description: string;
  /** Suffix shown after the value (e.g. `%`). Empty for plain counts. */
  unit: string;
  decimals: number;
  kind: "area" | "line";
  series: IneSeriesRef[];
  /** Multiplier applied to raw values (e.g. 1000 when the INE reports thousands). */
  scale?: number;
  /** Short note about the source table/operation. */
  source: string;
}

export interface IneIndicator extends SeriesIndicator {
  /** Number of most recent observations to request. */
  nult: number;
}

/**
 * Curated headline indicators. scripts/actualizar-indicadores.mjs downloads
 * their series, so run it after adding one.
 */
export const INE_INDICATORS: IneIndicator[] = [
  {
    id: "ipc",
    theme: "economia",
    title: "Inflación (IPC)",
    description: "Variación anual del Índice de Precios de Consumo, índice general nacional.",
    unit: "%",
    decimals: 1,
    nult: 72,
    kind: "area",
    series: [{ cod: "IPC290750", label: "Variación anual", color: "ink" }],
    source: "INE, IPC (índice general nacional)",
  },
  {
    id: "pib",
    theme: "economia",
    title: "PIB (variación anual)",
    description:
      "Producto interior bruto a precios de mercado, índice de volumen encadenado, variación interanual.",
    unit: "%",
    decimals: 1,
    nult: 48,
    kind: "area",
    series: [{ cod: "CNTR6723", label: "PIB", color: "ink" }],
    source: "INE, Contabilidad Nacional Trimestral",
  },
  {
    id: "paro",
    theme: "empleo",
    title: "Tasa de paro",
    description: "Porcentaje de población activa en situación de paro (EPA), por grupo de edad.",
    unit: "%",
    decimals: 2,
    nult: 48,
    kind: "line",
    series: [
      { cod: "EPA452434", label: "Total", color: "ink" },
      { cod: "EPA452436", label: "Menores de 25", color: "rust" },
      { cod: "EPA452438", label: "De 25 a 54", color: "blue" },
      { cod: "EPA452439", label: "55 y más", color: "ochre" },
    ],
    source: "INE, Encuesta de Población Activa (EPA)",
  },
  {
    id: "ocupados-activos",
    theme: "empleo",
    title: "Ocupados y activos",
    description: "Población ocupada y activa según la EPA (personas).",
    unit: "personas",
    decimals: 0,
    nult: 48,
    kind: "line",
    scale: 1000, // the EPA reports these series in thousands
    series: [
      { cod: "EPA387794", label: "Activos", color: "blue" },
      { cod: "EPA387796", label: "Ocupados", color: "ink" },
    ],
    source: "INE, Encuesta de Población Activa (EPA)",
  },
  {
    id: "poblacion",
    theme: "demografia",
    title: "Población residente",
    description: "Población residente en España (Estadística Continua de Población).",
    unit: "personas",
    decimals: 0,
    nult: 28,
    kind: "area",
    series: [{ cod: "ECP320", label: "Total", color: "ink" }],
    source: "INE, Estadística Continua de Población",
  },
  {
    id: "poblacion-sexo",
    theme: "demografia",
    title: "Población por sexo",
    description: "Evolución de la población residente desagregada por sexo.",
    unit: "personas",
    decimals: 0,
    nult: 28,
    kind: "line",
    series: [
      { cod: "ECP319", label: "Hombres", color: "blue" },
      { cod: "ECP318", label: "Mujeres", color: "ochre" },
    ],
    source: "INE, Estadística Continua de Población",
  },
  {
    id: "ipv",
    theme: "vivienda",
    title: "Precio de la vivienda (IPV)",
    description: "Índice de Precios de Vivienda, índice general nacional, variación anual.",
    unit: "%",
    decimals: 1,
    nult: 48,
    kind: "area",
    series: [{ cod: "IPV1376", label: "Variación anual", color: "ink" }],
    source: "INE, Índice de Precios de Vivienda",
  },
  {
    id: "transmisiones-vivienda",
    theme: "vivienda",
    title: "Transmisiones de viviendas",
    description: "Número de fincas urbanas (viviendas) transmitidas al año en España.",
    unit: "transmisiones",
    decimals: 0,
    nult: 16,
    kind: "area",
    series: [{ cod: "ETDP2201", label: "Viviendas", color: "ink" }],
    source: "INE, Transmisiones de Derechos de la Propiedad",
  },
];

/** Series of the Banco de España (OD-51), in public/data/hipotecas.json: scripts/actualizar-hipotecas.mjs. */
export const EURIBOR = "D_1NBAF472";
/** The average rate of new mortgages, the «IRPH de entidades». */
export const MORTGAGE_RATE = "D_1T9H0000";

const BDE_SOURCE = "Banco de España, tipos de referencia oficiales del mercado hipotecario";

export const MORTGAGE_INDICATORS: SeriesIndicator[] = [
  {
    id: "euribor",
    theme: "hipotecas",
    title: "Euríbor a un año",
    description: "Media de cada mes del Euríbor a doce meses, el índice de casi todas las hipotecas variables.",
    unit: "%",
    decimals: 3,
    kind: "area",
    series: [{ cod: EURIBOR, label: "Euríbor", color: "ink" }],
    source: `${BDE_SOURCE}. El Euríbor lo calcula el EMMI`,
  },
  {
    id: "tipo-hipotecas",
    theme: "hipotecas",
    title: "Tipo medio de las hipotecas",
    description:
      "Interés medio (TAE) de las hipotecas a más de tres años para comprar vivienda libre que firman los bancos en España: el IRPH de entidades.",
    unit: "%",
    decimals: 3,
    kind: "line",
    series: [
      { cod: MORTGAGE_RATE, label: "Hipotecas (IRPH)", color: "ink" },
      { cod: EURIBOR, label: "Euríbor", color: "rust" },
    ],
    source: BDE_SOURCE,
  },
];

export const indicatorsByTheme = (theme: IneTheme): SeriesIndicator[] =>
  theme === "hipotecas" ? MORTGAGE_INDICATORS : INE_INDICATORS.filter((i) => i.theme === theme);
