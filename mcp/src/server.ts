import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { es } from "zod/locales";
import { MCP_NAME, MCP_TOOLS, type McpToolName } from "@/lib/mcp";
import { DataError, type Load } from "./data";
import { QueryError } from "./names";
import {
  aeropuertos,
  type Answer,
  buscarDatos,
  carburantes,
  embalseBuscar,
  embalsesEstado,
  embalsesHistorico,
  embalsesIslas,
  indicadores,
  INDICATOR_IDS,
  ISLANDS,
  lluvia,
  paro,
  QUAKE_DAYS,
  rios,
  ROAD_SERIES,
  sequia,
  STEPS,
  temperatura,
  terremotos,
  trafico,
  WEB,
} from "./tools";

// The errors of the parameters, in Spanish as everything else.
z.config(es());

export const VERSION = "1.0.0";

/** Most characters of an answer, so as not to fill the context of whoever asks. */
export const MAX_ANSWER = 20_000;

const INSTRUCTIONS = `Datos abiertos oficiales de España, de ${WEB}: embalses, lluvia, temperatura, ríos, escasez de agua, carburantes, paro, tráfico, indicadores del INE, aeropuertos y terremotos. Solo lectura.
Si no sabes qué herramienta usar, empieza por buscar_datos.
Cada respuesta trae «datos», «avisos», «fuentes» y «pagina». Al dar una cifra, di su fecha y cita su fuente; respeta los avisos y di si es provisional. null es «sin dato», nunca cero.
No son datos en directo: la fecha de cada uno está en fuentes[].fecha_dato.`;

const name = (what: string) => z.string().trim().min(2).max(60).describe(what);
const province = name("Provincia, en castellano o en su lengua: «Sevilla», «Bizkaia», «Lérida». No vale una comunidad autónoma ni un municipio.").optional();
const basin = name("Cuenca hidrográfica: «Tajo», «Miño-Sil», «Cantábrico Oriental»…").optional();
const date = z
  .string()
  .regex(/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, "Escribe la fecha como 2026-12-22, 2026-12 o 2026")
  .optional();

/** What each tool accepts, and what its description adds to the one of the web. */
const INPUTS = {
  buscar_datos: {
    more: "Úsala primero si no sabes si un dato está o qué herramienta lo da. También dice qué queda fuera y por qué.",
    input: z.strictObject({ texto: z.string().trim().max(80).describe("Tema, por ejemplo «sequía» o «precio de la gasolina». Sin él, devuelve el índice entero.").optional() }),
    run: (_: Load, args) => buscarDatos(args),
  } satisfies Tool<{ texto?: string }>,
  embalses_estado: {
    more: "Sin parámetros, el total de España y todas las cuencas. Con una cuenca o una provincia, su total y sus embalses más grandes. No incluye las islas, Ceuta ni Melilla: para eso, embalses_islas.",
    input: z.strictObject({ cuenca: basin, provincia: province }),
    run: embalsesEstado,
  } satisfies Tool<{ cuenca?: string; provincia?: string }>,
  embalse_buscar: {
    more: "Vale una parte del nombre. Solo los embalses peninsulares de más de 5 hm³.",
    input: z.strictObject({ nombre: name("Nombre del embalse, o una parte: «Mequinenza», «La Serena»."), limite: z.int().min(1).max(20).default(5).describe("Cuántos embalses como mucho.") }),
    run: embalseBuscar,
  } satisfies Tool<{ nombre: string; limite: number }>,
  embalses_historico: {
    more: "Da también el mínimo y el máximo del periodo. Sin fechas, los últimos 60 puntos; con «desde», hasta 260.",
    input: z.strictObject({
      cuenca: basin,
      desde: date.describe("Desde qué fecha: 2026-12-22, 2026-12 o 2026. La serie empieza en 1988."),
      hasta: date.describe("Hasta qué fecha, incluida: 2026-12-22, 2026-12 o 2026."),
      cada: z.enum(STEPS).default("mes").describe("Un punto por semana, por mes o por año."),
    }),
    run: embalsesHistorico,
  } satisfies Tool<{ cuenca?: string; desde?: string; hasta?: string; cada: (typeof STEPS)[number] }>,
  embalses_islas: {
    more: "Cada lugar mide cosas distintas y en su fecha: no se suman.",
    input: z.strictObject({ lugar: z.enum(ISLANDS).describe("Sin él, todos.").optional() }),
    run: embalsesIslas,
  } satisfies Tool<{ lugar?: (typeof ISLANDS)[number] }>,
  lluvia: {
    more: "Sin parámetros, la península y cada zona desde el 1 de octubre. Con un lugar, también la de la última semana en cada estación. No es una previsión.",
    input: z.strictObject({ lugar: name("Una cuenca o zona («Ebro», «Islas Canarias») o una estación («Santander»).").optional() }),
    run: lluvia,
  } satisfies Tool<{ lugar?: string }>,
  temperatura: {
    more: "También en las islas. No es la temperatura de ahora ni una previsión.",
    input: z.strictObject({ lugar: name("Capital, provincia o isla. Sin él, todas.").optional() }),
    run: temperatura,
  } satisfies Tool<{ lugar?: string }>,
  rios: {
    more: "Sin parámetros, cuántas estaciones de cada cuenca están por debajo de lo normal. Con un río o una cuenca, el caudal de cada estación.",
    input: z.strictObject({ rio: name("Río, o lugar de la estación: «Duero», «Zaragoza».").optional(), cuenca: basin }),
    run: rios,
  } satisfies Tool<{ rio?: string; cuenca?: string }>,
  sequia: {
    more: "Solo las cuencas que gestiona el Estado, Ceuta y Melilla. Sin parámetros, el resumen; con una cuenca, cada una de sus unidades y de sus acuíferos.",
    input: z.strictObject({ cuenca: basin }),
    run: sequia,
  } satisfies Tool<{ cuenca?: string }>,
  carburantes: {
    more: "Gasolina 95 y gasóleo A, en euros por litro. Sin parámetros, España y todas las provincias. Con una provincia, también sus cinco gasolineras más baratas.",
    input: z.strictObject({ provincia: province, dias: z.int().min(0).max(370).default(0).describe("Días de evolución de la media, contados desde el último. 0, sin evolución.") }),
    run: carburantes,
  } satisfies Tool<{ provincia?: string; dias: number }>,
  paro: {
    more: "Sin parámetros, España y todas las provincias. Con una provincia, sus cifras y sus cambios en un mes y en un año.",
    input: z.strictObject({ provincia: province, meses: z.int().min(1).max(25).default(1).describe("Meses de evolución, contados desde el último. 1, solo el último.") }),
    run: paro,
  } satisfies Tool<{ provincia?: string; meses: number }>,
  trafico: {
    more: "Compara este año con el anterior hasta el mismo día y da el último anuario definitivo.",
    input: z.strictObject({
      provincia: province,
      serie: z.enum(ROAD_SERIES).describe("«meses»: fallecidos por mes de los últimos diez años, solo de España. «anos»: el anuario desde 1993.").optional(),
    }),
    run: trafico,
  } satisfies Tool<{ provincia?: string; serie?: (typeof ROAD_SERIES)[number] }>,
  indicadores: {
    more: "Son de toda España. Sin parámetros, el último dato de todos. Con un indicador, su evolución. El paro por provincia está en paro.",
    input: z.strictObject({ indicador: z.enum(INDICATOR_IDS).describe("Cuál. Sin él, el último dato de todos.").optional(), ultimos: z.int().min(1).max(170).default(12).describe("Cuántos periodos, contados desde el último.") }),
    run: indicadores,
  } satisfies Tool<{ indicador?: string; ultimos: number }>,
  aeropuertos: {
    more: "Compara con el mismo mes del año anterior.",
    input: z.strictObject({ aeropuerto: name("Nombre o código OACI: «Barajas», «LEBL». Sin él, todos.").optional() }),
    run: aeropuertos,
  } satisfies Tool<{ aeropuerto?: string }>,
  terremotos: {
    more: "NO es en directo: la copia puede tener días o semanas, y la respuesta dice de cuándo es. No la uses para avisos ni emergencias.",
    input: z.strictObject({
      dias: z.union([z.literal(3), z.literal(10), z.literal(30)]).default(10).describe(`Días antes de la copia: ${QUAKE_DAYS.join(", ")}.`),
      magnitud_minima: z.number().min(0).max(10).default(0).describe("Magnitud mínima. 0, todos."),
      lugar: name("Parte del lugar que da el IGN, por ejemplo «Alborán».").optional(),
      limite: z.int().min(1).max(50).default(20).describe("Cuántos terremotos como mucho, los más recientes."),
    }),
    run: (load: Load, args) => terremotos(load, args),
  } satisfies Tool<{ dias: 3 | 10 | 30; magnitud_minima: number; lugar?: string; limite: number }>,
};

interface Tool<Args> {
  more: string;
  input: z.ZodType<Args>;
  run: (load: Load, args: Args) => Answer | Promise<Answer>;
}

const failure = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });

async function answer(tool: Tool<unknown>, load: Load, args: unknown) {
  try {
    const { datos, avisos, fuentes, pagina } = await tool.run(load, args);
    const text = JSON.stringify({ datos, avisos, fuentes, pagina });
    if (text.length > MAX_ANSWER) return failure("La respuesta es demasiado larga. Pide un lugar o un periodo más corto.");
    return { content: [{ type: "text" as const, text }] };
  } catch (error) {
    if (error instanceof QueryError || error instanceof DataError) return failure(error.message);
    // A failure of ours: without details, and without logging what was asked.
    return failure("Ha fallado algo al preparar la respuesta. Prueba otra vez en unos minutos.");
  }
}

/** A server with every tool, for one request: it keeps nothing between two of them. */
export function createServer(load: Load): McpServer {
  const server = new McpServer({ name: MCP_NAME, title: "OpenData España", version: VERSION, websiteUrl: `${WEB}/mcp` }, { instructions: INSTRUCTIONS });
  for (const { name, title, about } of MCP_TOOLS) {
    const tool = INPUTS[name as McpToolName] as unknown as Tool<unknown>;
    server.registerTool(
      name,
      {
        title,
        description: `${about} ${tool.more}`,
        inputSchema: tool.input,
        annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      },
      (args: unknown) => answer(tool, load, args),
    );
  }
  return server;
}

/**
 * What is slow the first time (preparing the checks and descriptions of the parameters) is done
 * when the Worker starts, which has its own time, and not in the first request, which in the free
 * plan has 10 ms of CPU.
 */
export function warmUp() {
  createServer(() => Promise.reject(new Error("Without data")));
  for (const { input } of Object.values(INPUTS)) {
    input.safeParse({});
    z.toJSONSchema(input, { io: "input" });
  }
}
