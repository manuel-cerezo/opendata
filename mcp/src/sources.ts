import type { McpToolName } from "@/lib/mcp";

/**
 * Where each figure comes from and what its publisher asks for in exchange (OD-78). Every answer
 * carries the ones it uses. Only sources whose conditions clearly allow to share the figures are
 * here; the rest are in EXCLUDED. The conditions are explained in «Datos» of the README.
 */
export interface Source {
  organismo: string;
  conjunto: string;
  url: string;
  licencia: string;
  /** Where the licence or the conditions are written. */
  condiciones: string;
  /** What to write next to the figures. */
  cita: string;
  /** True when the publisher itself says that the figures may still change. */
  provisional?: true;
}

/** A source with the date of the figures of this answer. */
export interface CitedSource extends Source {
  fecha_dato: string;
  actualizado?: string;
}

const CC_BY = "https://creativecommons.org/licenses/by/4.0/deed.es";
const MITECO = "Ministerio para la Transición Ecológica y el Reto Demográfico (MITECO)";
const MITECO_LEGAL = "https://www.miteco.gob.es/es/atencion-al-ciudadano/aviso-legal.html";
const MITECO_TERMS = "Reutilización libre citando la fuente y conservando la fecha de actualización (aviso legal, Ley 37/2007)";
const BULLETIN = "https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html";

export const SOURCES = {
  embalses: {
    organismo: MITECO,
    conjunto: "Boletín hidrológico semanal: embalses peninsulares de más de 5 hm³",
    url: BULLETIN,
    licencia: MITECO_TERMS,
    condiciones: MITECO_LEGAL,
    cita: "Fuente: MITECO, boletín hidrológico semanal (datos provisionales)",
    provisional: true,
  },
  lluvia: {
    organismo: MITECO,
    conjunto: "Boletín hidrológico semanal: pluviómetros",
    url: BULLETIN,
    licencia: MITECO_TERMS,
    condiciones: MITECO_LEGAL,
    cita: "Fuente: MITECO, boletín hidrológico semanal (datos provisionales). Lo normal es un cálculo de OpenData",
    provisional: true,
  },
  rios: {
    organismo: MITECO,
    conjunto: "Boletín hidrológico semanal: caudales de los ríos",
    url: BULLETIN,
    licencia: MITECO_TERMS,
    condiciones: MITECO_LEGAL,
    cita: "Fuente: MITECO, boletín hidrológico semanal (datos provisionales). Lo normal es un cálculo de OpenData",
    provisional: true,
  },
  acuiferos: {
    organismo: MITECO,
    conjunto: "Boletín hidrológico: situación de los piezómetros de referencia",
    url: BULLETIN,
    licencia: MITECO_TERMS,
    condiciones: MITECO_LEGAL,
    cita: "Fuente: MITECO, boletín hidrológico, piezómetros de referencia",
  },
  escasez: {
    organismo: `${MITECO}, Observatorio Nacional de la Sequía`,
    conjunto: "Informe mensual de seguimiento de la sequía y la escasez: indicadores por demarcación",
    url: "https://www.miteco.gob.es/es/agua/temas/observatorio-nacional-de-la-sequia/informes-mapas-seguimiento.html",
    licencia: MITECO_TERMS,
    condiciones: MITECO_LEGAL,
    cita: "Fuente: MITECO, Observatorio Nacional de la Sequía, informe mensual",
  },
  carburantes: {
    organismo: MITECO,
    conjunto: "Geoportal de Gasolineras: precios de los carburantes",
    url: "https://geoportalgasolineras.es/",
    licencia: "CC BY 4.0",
    condiciones: CC_BY,
    cita: "Fuente: Geoportal de Gasolineras, MITECO (CC BY 4.0). Las medias son de OpenData",
  },
  temperatura: {
    organismo: "Agencia Estatal de Meteorología (AEMET)",
    conjunto: "Datos diarios y valores normales 1991-2020 de AEMET OpenData",
    url: "https://opendata.aemet.es/",
    licencia: "Reutilización libre, también comercial, citando a AEMET y la fecha, sin cambiar el sentido de los datos",
    condiciones: "https://www.aemet.es/es/nota_legal",
    cita: "Fuente: AEMET. La media de la semana y lo normal de esos días son cálculos de OpenData",
  },
  paro: {
    organismo: "Servicio Público de Empleo Estatal (SEPE)",
    conjunto: "Paro registrado por municipio, sumado por provincias",
    url: "https://datos.gob.es/es/catalogo/ea0041513-paro-registrado-por-municipio",
    licencia: "CC BY 4.0",
    condiciones: CC_BY,
    cita: "Fuente: SEPE, paro registrado por municipio (CC BY 4.0). Las sumas por provincia son de OpenData",
  },
  epa: {
    organismo: "Instituto Nacional de Estadística (INE)",
    conjunto: "Encuesta de Población Activa (EPA): tasa de paro por provincia",
    url: "https://www.ine.es/jaxiT3/Tabla.htm?t=65349",
    licencia: "CC BY 4.0",
    condiciones: "https://www.ine.es/dyngs/AYU/index.htm?cid=125",
    cita: "Elaboración propia con datos extraídos del sitio web del INE: www.ine.es",
  },
  afiliados: {
    organismo: "Ministerio de Inclusión, Seguridad Social y Migraciones",
    conjunto: "Afiliados medios en alta laboral por provincia y régimen",
    url: "https://w6.seg-social.es/PXWeb/pxweb/es/Afiliados%20en%20alta%20laboral/",
    licencia: "Reutilización libre, también comercial, citando la fuente y la fecha, sin desnaturalizar los datos",
    condiciones: "https://www.seg-social.es/wps/portal/wss/internet/AvisoLegal",
    cita: "Fuente: Seguridad Social, afiliados medios",
  },
  trafico: {
    organismo: "Dirección General de Tráfico (DGT)",
    conjunto: "Informe diario de siniestralidad a 24 horas en vías interurbanas",
    url: "https://www.dgt.es/menusecundario/dgt-en-cifras/",
    licencia: "Condiciones generales de reutilización (Ley 37/2007 y Real Decreto 1495/2011): citar la fuente y la fecha",
    condiciones: "https://datos.gob.es/es/aviso-legal",
    cita: "Fuente: DGT, informe diario a 24 horas (datos provisionales). La DGT no respalda esta web",
    provisional: true,
  },
  traficoAnuario: {
    organismo: "Dirección General de Tráfico (DGT)",
    conjunto: "Anuario estadístico de accidentes: series históricas",
    url: "https://www.dgt.es/menusecundario/dgt-en-cifras/",
    licencia: "Condiciones generales de reutilización (Ley 37/2007 y Real Decreto 1495/2011): citar la fuente y la fecha",
    condiciones: "https://datos.gob.es/es/aviso-legal",
    cita: "Fuente: DGT, anuario estadístico de accidentes. La DGT no respalda esta web",
  },
  ine: {
    organismo: "Instituto Nacional de Estadística (INE)",
    conjunto: "Series del INE (IPC, Contabilidad Nacional, EPA, población, vivienda, hipotecas y turismo)",
    url: "https://www.ine.es/",
    licencia: "CC BY 4.0",
    condiciones: "https://www.ine.es/dyngs/AYU/index.htm?cid=125",
    cita: "Elaboración propia con datos extraídos del sitio web del INE: www.ine.es",
  },
  aeropuertos: {
    organismo: "Eurostat",
    conjunto: "avia_paoa: pasajeros a bordo por aeropuerto",
    url: "https://ec.europa.eu/eurostat/databrowser/view/avia_paoa/default/table",
    licencia: "CC BY 4.0",
    condiciones: "https://ec.europa.eu/eurostat/about-us/policies/copyright",
    cita: "Fuente: Eurostat, avia_paoa (CC BY 4.0)",
  },
  terremotos: {
    organismo: "Instituto Geográfico Nacional (IGN), Red Sísmica Nacional",
    conjunto: "Terremotos próximos de los últimos 3, 10 y 30 días",
    url: "https://www.ign.es/web/ign/portal/ultimos-terremotos",
    licencia: "CC BY 4.0",
    condiciones: "https://www.ign.es/web/ign/portal/info-aviso-legal",
    cita: "Fuente: Instituto Geográfico Nacional (CC BY 4.0). Datos provisionales",
    provisional: true,
  },
  baleares: {
    organismo: "Direcció General de Recursos Hídrics, Govern de les Illes Balears",
    conjunto: "Reservas hídricas e índice de sequía",
    url: "https://www.caib.es/sites/aigua/es/evolucion_de_las_reservas_hidricas_e_indice_de_sequia-22867/",
    licencia: "CC BY-SA: lo que se derive de estos datos se publica con la misma licencia",
    condiciones: "https://www.caib.es/webgoib/av%C3%ADs-legal",
    cita: "Fuente: Direcció General de Recursos Hídrics, Govern de les Illes Balears (CC BY-SA)",
  },
  ceutaMelilla: {
    organismo: "SAIH Guadalquivir (Confederación Hidrográfica del Guadalquivir)",
    conjunto: "Embalses de Ceuta y Melilla",
    url: "https://www.chguadalquivir.es/saih/CeutaMelilla.aspx",
    licencia: "Reproducción autorizada citando el origen",
    condiciones: "https://www.chguadalquivir.es/saih/AvisoLegal.aspx",
    cita: "Fuente: SAIH Guadalquivir (CHG). Datos no contrastados",
    provisional: true,
  },
  granCanaria: {
    organismo: "Consejo Insular de Aguas de Gran Canaria",
    conjunto: "Volúmenes de las presas a fin de mes",
    url: "https://www.aguasgrancanaria.com/presas/volumenes.php",
    licencia: "Reproducción autorizada citando el origen",
    condiciones: "https://www.aguasgrancanaria.com/el_consejo/avisos.php",
    cita: "Fuente: Consejo Insular de Aguas de Gran Canaria",
  },
  tenerife: {
    organismo: "Consejo Insular de Aguas de Tenerife",
    conjunto: "Obras de captación de aguas subterráneas de la isla de Tenerife",
    url: "https://datos.tenerife.es/ckan/dataset/obras-de-captacion-de-aguas-subterraneas-de-la-isla-de-tenerife",
    licencia: "CC BY",
    condiciones: CC_BY,
    cita: "Fuente: Consejo Insular de Aguas de Tenerife, datos.tenerife.es (CC BY)",
  },
} as const satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;

/** The source with the date of its figures, or its month or quarter. */
export const cite = (id: SourceId, fecha_dato: string, actualizado?: string): CitedSource => ({
  ...SOURCES[id],
  fecha_dato,
  ...(actualizado && { actualizado }),
});

export interface CatalogueEntry {
  tema: string;
  herramienta: McpToolName;
  contiene: string;
  frecuencia: string;
  fuentes: SourceId[];
  pagina: string;
  /** More words to find it by. */
  palabras: string;
}

export const CATALOGUE: CatalogueEntry[] = [
  { tema: "Embalses de la península", herramienta: "embalses_estado", contiene: "Agua, capacidad y llenado de España, 16 cuencas y 47 provincias, con el cambio de la semana y frente a otros años", frecuencia: "Semanal", fuentes: ["embalses"], pagina: "/embalses", palabras: "pantanos agua reservas hídricas cuencas sequía" },
  { tema: "Cada embalse", herramienta: "embalse_buscar", contiene: "Los embalses de más de 5 hm³, uno a uno", frecuencia: "Semanal", fuentes: ["embalses"], pagina: "/embalses", palabras: "pantano presa nivel" },
  { tema: "Historia de los embalses desde 1988", herramienta: "embalses_historico", contiene: "Llenado y agua de España y de cada cuenca, semana a semana", frecuencia: "Semanal", fuentes: ["embalses"], pagina: "/embalses", palabras: "serie histórica evolución récord pantanos" },
  { tema: "Agua en las islas, Ceuta y Melilla", herramienta: "embalses_islas", contiene: "Reservas de Baleares, presas de Gran Canaria, galerías y pozos de Tenerife y embalses de Ceuta y Melilla", frecuencia: "Mensual; Ceuta y Melilla, diaria; Tenerife, sin periodicidad fija", fuentes: ["baleares", "granCanaria", "tenerife", "ceutaMelilla"], pagina: "/embalses", palabras: "mallorca menorca ibiza eivissa canarias embalses pantanos" },
  { tema: "Lluvia", herramienta: "lluvia", contiene: "Lluvia de la semana y desde el 1 de octubre en 65 estaciones y por cuencas, frente a lo normal", frecuencia: "Semanal", fuentes: ["lluvia"], pagina: "/?capa=lluvia", palabras: "precipitación pluviómetros año hidrológico tiempo clima" },
  { tema: "Temperatura", herramienta: "temperatura", contiene: "Temperatura media de la última semana en las capitales y en las islas, frente a lo normal de 1991-2020", frecuencia: "Diaria, con unos cuatro días de retraso", fuentes: ["temperatura"], pagina: "/?capa=temperatura", palabras: "calor frío clima tiempo aemet" },
  { tema: "Caudal de los ríos", herramienta: "rios", contiene: "Caudal en 124 estaciones de aforo, frente a lo normal", frecuencia: "Semanal", fuentes: ["rios"], pagina: "/?capa=rios", palabras: "río aforo crecida agua" },
  { tema: "Escasez de agua y acuíferos", herramienta: "sequia", contiene: "Escenario de escasez de cada unidad territorial y nivel de 50 piezómetros, en las cuencas que gestiona el Estado", frecuencia: "Mensual", fuentes: ["escasez", "acuiferos"], pagina: "/embalses", palabras: "sequía emergencia alerta prealerta subterráneas agua piezómetros" },
  { tema: "Precio de los carburantes", herramienta: "carburantes", contiene: "Gasolina 95 y diésel: media de España y de cada provincia, cinco gasolineras más baratas de cada una y evolución diaria", frecuencia: "Diaria", fuentes: ["carburantes"], pagina: "/carburantes", palabras: "gasolina gasoil gasóleo diesel gasolineras combustible" },
  { tema: "Paro y afiliados", herramienta: "paro", contiene: "Paro registrado, tasa de paro de la EPA y afiliados a la Seguridad Social, en España y por provincia", frecuencia: "Mensual; la tasa de la EPA, trimestral", fuentes: ["paro", "epa", "afiliados"], pagina: "/paro", palabras: "desempleo empleo trabajo sepe seguridad social" },
  { tema: "Muertos en carretera", herramienta: "trafico", contiene: "Fallecidos en lo que va de año, por meses desde 1993 y por provincia", frecuencia: "Diaria", fuentes: ["trafico", "traficoAnuario"], pagina: "/trafico", palabras: "tráfico accidentes siniestralidad dgt fallecidos coches" },
  { tema: "Indicadores económicos y sociales", herramienta: "indicadores", contiene: "Inflación, PIB, tasa de paro, ocupados, población, defunciones, precio y ventas de vivienda, hipotecas inscritas y turismo", frecuencia: "Según la serie: semanal, mensual, trimestral o anual", fuentes: ["ine"], pagina: "/indicadores", palabras: "ipc economía ine demografía hoteles turistas casa" },
  { tema: "Pasajeros de los aeropuertos", herramienta: "aeropuertos", contiene: "Pasajeros de los principales aeropuertos en el último mes completo y un año antes", frecuencia: "Mensual, con varios meses de retraso", fuentes: ["aeropuertos"], pagina: "/?capa=aeropuertos", palabras: "aviones vuelos turismo aena" },
  { tema: "Terremotos", herramienta: "terremotos", contiene: "Terremotos de 3, 10 y 30 días en España y su entorno, de una copia guardada: no es en directo", frecuencia: "Sin periodicidad fija", fuentes: ["terremotos"], pagina: "/?capa=terremotos", palabras: "sismos seísmos magnitud ign" },
];

/** What OpenData shows on its web but this server doesn't give, and why. */
export const EXCLUDED = [
  { tema: "Electricidad por fuente, demanda y producción hidráulica", motivo: "Red Eléctrica permite publicar sus datos con fines informativos y no comerciales, pero no dice nada de redistribuirlos", pagina: "/electricidad", palabras: "luz renovable eólica solar nuclear energía ree" },
  { tema: "Euríbor y tipo medio de las hipotecas", motivo: "Las condiciones del Banco de España no cubren los datos de terceros, y el Euríbor es del EMMI", pagina: "/euribor", palabras: "interés banco hipoteca irph" },
  { tema: "Valor tasado de la vivienda por provincia", motivo: "Acaba de llegar a la web y todavía no está aquí. En indicadores sí está el índice de precios del INE, de toda España", pagina: "/vivienda", palabras: "casa piso metro cuadrado precio" },
  { tema: "Comparación con la Unión Europea, elecciones y catálogo de datos.gob.es", motivo: "La web los consulta en directo o enlaza sus fuentes, así que no hay un fichero propio que leer", pagina: "/catalogo", palabras: "europa eurostat resultados electorales datasets" },
] as const;
