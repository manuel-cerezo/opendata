/**
 * The public MCP server (OD-78): its address and its tools, shared by the Worker (mcp/) and the
 * page /mcp, so that both always say the same.
 */
export const MCP_PATH = "/mcp";
export const MCP_URL = "https://mcp.opendata.manuelcerezo.com/mcp";
/** Name people give it in their client. */
export const MCP_NAME = "opendata-es";

/** Requests a minute from one address, in each Cloudflare location (mcp/wrangler.jsonc). */
export const MCP_REQUESTS_PER_MINUTE = 60;

export const MCP_TOOLS = [
  { name: "buscar_datos", title: "Qué datos hay", about: "Qué datos hay, de qué fuente, con qué licencia y con qué herramienta se piden." },
  { name: "embalses_estado", title: "Agua embalsada", about: "El agua embalsada en España, en cada cuenca o en una provincia, según el último boletín." },
  { name: "embalse_buscar", title: "Un embalse", about: "Un embalse por su nombre: cuánta agua tiene, su cambio en la semana y en un año." },
  { name: "embalses_historico", title: "Historia de los embalses", about: "El llenado de España o de una cuenca desde 1988, por semanas, meses o años." },
  { name: "embalses_islas", title: "Agua en las islas, Ceuta y Melilla", about: "Las reservas de Baleares, las presas de Gran Canaria, las galerías y pozos de Tenerife y los embalses de Ceuta y Melilla." },
  { name: "lluvia", title: "Lluvia", about: "La lluvia de la última semana y la caída desde el 1 de octubre, frente a lo normal." },
  { name: "temperatura", title: "Temperatura", about: "La temperatura media de la última semana en cada capital, frente a lo normal." },
  { name: "rios", title: "Caudal de los ríos", about: "El caudal de los ríos en las estaciones de aforo, frente a lo normal." },
  { name: "sequia", title: "Escasez de agua y acuíferos", about: "Los escenarios de escasez de agua y el nivel de los acuíferos de cada cuenca." },
  { name: "carburantes", title: "Precio de los carburantes", about: "El precio de la gasolina y del diésel en España y en cada provincia, con las gasolineras más baratas." },
  { name: "paro", title: "Paro y afiliados", about: "El paro registrado, la tasa de paro y los afiliados a la Seguridad Social, en España y por provincia." },
  { name: "trafico", title: "Muertos en carretera", about: "Los muertos en carretera en lo que va de año, por meses y por provincia." },
  { name: "indicadores", title: "Indicadores económicos y sociales", about: "Inflación, PIB, paro, población, defunciones, vivienda, hipotecas y turismo." },
  { name: "aeropuertos", title: "Pasajeros de los aeropuertos", about: "Los pasajeros de los principales aeropuertos en el último mes completo." },
  { name: "terremotos", title: "Terremotos", about: "Los terremotos de la última copia guardada del Instituto Geográfico Nacional." },
] as const;

export type McpToolName = (typeof MCP_TOOLS)[number]["name"];
