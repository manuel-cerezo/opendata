import { INE_INDICATORS } from "@/constants/ineIndicators";
import { PROVINCES } from "@/constants/provinces";
import type { Fuel, FuelAverages } from "@/lib/api/carburantes";
import type { ArchiveVolumes, Reservoir } from "@/lib/api/embalses";
import type { MonthlyByProvince } from "@/lib/api/paro";
import type { RainFigure } from "@/lib/api/rainYear";
import type { YearToDate } from "@/lib/api/trafico";
import { basinChanges, basinPath, type Changes, fillPercent, groupByBasin } from "@/lib/embalses";
import { groupByProvince, provincePath, provinceSlug } from "@/lib/provincias";
import { zoneOfBasin } from "@/lib/rainYear";
import { displayName, otherNames, reservoirProvinces } from "@/lib/reservoirNames";
import type { Load } from "./data";
import { findByName, findProvince, nameKey, oneByName, provinceNames, QueryError } from "./names";
import { CATALOGUE, cite, type CitedSource, EXCLUDED, type Source, SOURCES } from "./sources";

/**
 * What each tool answers, from the published files and nothing else. A missing figure is null,
 * never zero, and each answer carries its sources with licence and date.
 */
export interface Answer {
  datos: unknown;
  /** What to know so as not to misread the figures. */
  avisos: string[];
  fuentes: (CitedSource | Pick<Source, "organismo" | "conjunto" | "licencia" | "url">)[];
  /** The page of the web with the same figures. */
  pagina: string;
}

export const WEB = "https://opendata.manuelcerezo.com";

const NO_DATA = "null quiere decir que no hay dato, no que sea cero.";
const PENINSULA = "Solo cuenta los embalses peninsulares de más de 5 hm³ del boletín. Las islas, Ceuta y Melilla van aparte, en embalses_islas.";
const PROVISIONAL_RESERVOIRS = "Datos provisionales: el Ministerio puede corregirlos después.";

const round = (value: number | null | undefined, decimals = 1): number | null =>
  value === null || value === undefined ? null : Number(value.toFixed(decimals));
const percentOf = (value: number | null, whole: number | null): number | null =>
  value === null || whole === null || whole <= 0 ? null : round((value * 100) / whole);
const difference = (now: number | null | undefined, before: number | null | undefined, decimals = 1): number | null =>
  now === null || now === undefined || before === null || before === undefined ? null : round(now - before, decimals);
const day = (iso: string) => iso.slice(0, 10).split("-").reverse().map(Number).join("/");

/** A long list as columns and rows, which takes half the space of repeating every key. */
const table = (columnas: string[], filas: unknown[][]) => ({ columnas, filas });

// ── Reservoirs ──────────────────────────────────────────────────────────────

const volumes = (water: number, capacity: number, changes: Changes) => ({
  agua_hm3: round(water),
  capacidad_hm3: round(capacity),
  llenado_pct: round(fillPercent({ water, capacity })),
  cambio_semana_hm3: round(changes.week),
  frente_a_hace_un_ano_hm3: round(changes.year),
  frente_a_media_5_anos_hm3: round(changes.fiveYears),
  frente_a_media_10_anos_hm3: round(changes.tenYears),
});

const changesOf = (r: Pick<Reservoir, "water" | "weekChange" | "yearAgo" | "fiveYearMean" | "tenYearMean">): Changes => ({
  week: r.weekChange,
  year: difference(r.water, r.yearAgo),
  fiveYears: difference(r.water, r.fiveYearMean),
  tenYears: difference(r.water, r.tenYearMean),
});

const reservoirRow = (r: Reservoir) => ({
  nombre: displayName(r.slug, r.name),
  ...(otherNames(r.slug).length && { otros_nombres: otherNames(r.slug) }),
  cuenca: r.basin,
  provincias: reservoirProvinces(r.slug),
  uso: r.use === "hydro" ? "hidroeléctrico" : "consumo (riego, abastecimiento e industria)",
  ...volumes(r.water, r.capacity, changesOf(r)),
  pagina: `${WEB}/embalses/${r.slug}`,
});

const RESERVOIRS_LISTED = 15;

export async function embalsesEstado(load: Load, { cuenca, provincia }: { cuenca?: string; provincia?: string }): Promise<Answer> {
  if (cuenca && provincia) throw new QueryError("Pide una cuenca o una provincia, no las dos a la vez.");
  const { date, totals, reservoirs, missingReservoirs = [] } = await load("embalses");
  const basins = groupByBasin(reservoirs);
  const fuentes = [cite("embalses", date)];
  const avisos = [PROVISIONAL_RESERVOIRS, PENINSULA];
  const absent = (names: string[]) => {
    if (names.length) avisos.push(`Sin dato en este boletín, y por eso fuera de las sumas: ${names.join(", ")}.`);
  };

  if (!cuenca && !provincia) {
    absent(missingReservoirs.map((r) => r.name));
    return {
      datos: {
        ambito: "España (península)",
        fecha: date,
        embalses: reservoirs.length,
        ...volumes(totals.water, totals.capacity, changesOf(totals)),
        cuencas: basins.map((b) => ({ cuenca: b.name, embalses: b.reservoirs.length, ...volumes(b.water, b.capacity, basinChanges(b)) })),
      },
      avisos: [...avisos, NO_DATA],
      fuentes,
      pagina: `${WEB}/embalses`,
    };
  }

  let place;
  if (provincia) {
    const name = findProvince(provincia).name;
    place = groupByProvince(reservoirs).find((p) => p.name === name);
    if (!place) throw new QueryError(`${name} no tiene embalses en el boletín. ${PENINSULA}`);
    avisos.push("Un embalse entre dos provincias cuenta entero en las dos: las provincias no suman el total de España.");
    absent(missingReservoirs.filter((r) => reservoirProvinces(r.slug).includes(name)).map((r) => r.name));
  } else {
    place = oneByName("cuenca", basins, cuenca!, (b) => [b.name]);
    const { name } = place;
    absent(missingReservoirs.filter((r) => r.basin === name).map((r) => r.name));
  }
  const largest = [...place.reservoirs].sort((a, b) => b.capacity - a.capacity).slice(0, RESERVOIRS_LISTED);
  if (largest.length < place.reservoirs.length) {
    avisos.push(`La lista lleva los ${largest.length} embalses más grandes de ${place.reservoirs.length}. Los demás, por su nombre, en embalse_buscar.`);
  }
  return {
    datos: {
      ambito: provincia ? `Provincia: ${place.name}` : `Cuenca: ${place.name}`,
      fecha: date,
      embalses: place.reservoirs.length,
      ...volumes(place.water, place.capacity, basinChanges(place)),
      mas_grandes: table(
        ["nombre", "agua_hm3", "capacidad_hm3", "llenado_pct", "cambio_semana_hm3"],
        largest.map((r) => [displayName(r.slug, r.name), round(r.water), round(r.capacity), round(fillPercent(r)), round(r.weekChange)]),
      ),
    },
    avisos: [...avisos, NO_DATA],
    fuentes,
    pagina: `${WEB}${provincia ? provincePath(place.name) : basinPath(place.name)}`,
  };
}

export async function embalseBuscar(load: Load, { nombre, limite }: { nombre: string; limite: number }): Promise<Answer> {
  const { date, reservoirs, missingReservoirs = [] } = await load("embalses");
  // «Embalse de Mequinenza», «pantano del Ebro»: the bulletin has only the name.
  const text = nameKey(nombre).replace(/^(el |la )?(embalse|pantano|presa) (de los |de las |de la |del |de )?/, "");
  const names = (r: Pick<Reservoir, "slug" | "name">) => [displayName(r.slug, r.name), r.name, ...otherNames(r.slug)];
  const found = findByName(reservoirs, text, names);
  const absent = findByName(missingReservoirs, text, names);
  if (!found.length && !absent.length) {
    throw new QueryError(`No hay ningún embalse que se llame «${nombre}» en el boletín. ${PENINSULA} Prueba con una parte del nombre, o pide su cuenca o su provincia en embalses_estado.`);
  }
  const shown = found.sort((a, b) => b.capacity - a.capacity).slice(0, limite);
  return {
    datos: { fecha: date, encontrados: found.length, embalses: shown.map(reservoirRow) },
    avisos: [
      PROVISIONAL_RESERVOIRS,
      ...(shown.length < found.length ? [`Se muestran los ${shown.length} más grandes de ${found.length}.`] : []),
      ...absent.map((r) => `${r.name} no tiene dato en este boletín: el último es del ${day(r.lastReported)}.`),
      NO_DATA,
    ],
    fuentes: [cite("embalses", date)],
    pagina: shown.length === 1 ? `${WEB}/embalses/${shown[0].slug}` : `${WEB}/embalses`,
  };
}

export const STEPS = ["semana", "mes", "ano"] as const;
export type Step = (typeof STEPS)[number];
/** Most points in a series, and how many come without dates. */
const MAX_POINTS = 260;
const DEFAULT_POINTS = 60;

export async function embalsesHistorico(
  load: Load,
  { cuenca, desde, hasta, cada }: { cuenca?: string; desde?: string; hasta?: string; cada: Step },
): Promise<Answer> {
  if (desde && hasta && desde > hasta) throw new QueryError("La fecha «desde» es posterior a «hasta».");
  const archive = await load("embalses-historico");
  const { dates } = archive;
  const basin = cuenca && oneByName("cuenca", Object.keys(archive.basins), cuenca, (name) => [name]);
  const pick = (from: ArchiveVolumes) => (basin ? from.basins[basin] : from.spain);
  const [percent, water, capacity] = [basin ? archive.basins[basin] : archive.spain, pick(archive.water), pick(archive.capacity)];

  // «2020» and «2020-05» work too: compared as text, «hasta» has to reach the end of its period.
  const weeks = dates.flatMap((date, i) => ((!desde || date >= desde) && (!hasta || date.slice(0, hasta.length) <= hasta) ? [i] : []));
  if (!weeks.length) throw new QueryError(`No hay boletines entre esas fechas: la serie va del ${day(dates[0])} al ${day(archive.date)}.`);
  const period = (i: number) => dates[i].slice(0, cada === "ano" ? 4 : cada === "mes" ? 7 : 10);
  const last = weeks.filter((week, i) => i === weeks.length - 1 || period(weeks[i + 1]) !== period(week));
  const shown = last.slice(-(desde ? MAX_POINTS : DEFAULT_POINTS));

  const known = weeks.filter((i) => percent[i] !== null).sort((a, b) => percent[a]! - percent[b]!);
  const extreme = (i: number | undefined) => (i === undefined ? null : { fecha: dates[i], llenado_pct: percent[i], agua_hm3: round(water[i]) });
  return {
    datos: {
      ambito: basin ? `Cuenca: ${basin}` : "España (península)",
      // Of every week asked for, not only of the points shown.
      periodo: { desde: dates[weeks[0]], hasta: dates[weeks.at(-1)!] },
      minimo: extreme(known[0]),
      maximo: extreme(known.at(-1)),
      serie: table(["fecha", "llenado_pct", "agua_hm3", "capacidad_hm3"], shown.map((i) => [dates[i], percent[i], round(water[i]), round(capacity[i])])),
    },
    avisos: [
      PROVISIONAL_RESERVOIRS,
      PENINSULA,
      ...(cada === "semana" ? [] : [`Cada punto es el último boletín ${cada === "mes" ? "del mes" : "del año"}, no una media.`]),
      ...(shown.length < last.length ? [`Se muestran los ${shown.length} últimos puntos de ${last.length}. Para ver otros, pide fechas más cortas o menos detalle («cada»).`] : []),
      "Cada semana cuenta solo los embalses que dieron dato, y la capacidad cambia con los años: para comparar épocas, mejor el llenado.",
      NO_DATA,
    ],
    fuentes: [cite("embalses", archive.date)],
    pagina: `${WEB}${basin ? basinPath(basin) : "/embalses"}`,
  };
}

export const ISLANDS = ["baleares", "gran_canaria", "tenerife", "ceuta", "melilla"] as const;
export type IslandPlace = (typeof ISLANDS)[number];

export async function embalsesIslas(load: Load, { lugar }: { lugar?: IslandPlace }): Promise<Answer> {
  const wants = (...places: IslandPlace[]) => !lugar || places.includes(lugar);
  const datos: Record<string, unknown> = {};
  const fuentes: CitedSource[] = [];
  const avisos = ["Cada lugar mide cosas distintas y en fechas distintas: no se pueden sumar entre sí ni con la península."];
  const [baleares, granCanaria, tenerife, cities] = await Promise.all([
    wants("baleares") ? load("baleares") : null,
    wants("gran_canaria") ? load("presas-gran-canaria") : null,
    wants("tenerife") ? load("captaciones-tenerife") : null,
    wants("ceuta", "melilla") ? load("ceuta-melilla") : null,
  ]);
  if (baleares) {
    const { reserves, drought } = baleares;
    datos.baleares = {
      mes_reservas: reserves.month,
      reservas_pct: reserves.total,
      islas: reserves.islands.map((i) => ({ isla: i.name, reservas_pct: i.reserves })),
      indice_sequia: { mes: drought.month, valor: drought.index },
    };
    fuentes.push(cite("baleares", reserves.month));
    avisos.push("En Baleares son reservas de agua, sobre todo subterránea, en porcentaje. El índice de sequía va de 0 a 1 y cuanto más bajo, peor.");
  }
  if (granCanaria) {
    const hm3 = (m3: number) => round(m3 / 1e6, 3);
    const { reservoirs, soria, months, month } = granCanaria;
    const latest = months.find((m) => m.month === month);
    datos.gran_canaria = {
      mes: month,
      agua_hm3: latest ? hm3(latest.volume) : null,
      llenado_pct: latest ? latest.percent : null,
      presas: reservoirs.map((r) => ({ nombre: r.name, agua_hm3: hm3(r.volume), capacidad_hm3: hm3(r.capacity), llenado_pct: percentOf(r.volume, r.capacity) })),
      soria_aparte: soria && { agua_hm3: hm3(soria.volume), maximo_registrado_hm3: hm3(soria.capacity), a_cero_desde: soria.zeroSince },
    };
    fuentes.push(cite("granCanaria", month));
    avisos.push("En Gran Canaria son solo las presas del Consejo Insular, a fin de mes. La de Soria es de otra entidad y no entra en la suma: sus ceros son los que publica la hoja del Consejo.");
  }
  if (tenerife) {
    const latest = (works: { year: number; flow: number; working: number }[]) => {
      const last = works.at(-1);
      return last ? { ano: last.year, caudal_l_s: last.flow, con_agua: last.working } : null;
    };
    datos.tenerife = {
      inventario: tenerife.updated,
      galerias: { obras: tenerife.counts.galerias, ...latest(tenerife.totals.galerias) },
      pozos: { obras: tenerife.counts.pozos, ...latest(tenerife.totals.pozos) },
      manantiales: { obras: tenerife.counts.manantiales },
    };
    fuentes.push(cite("tenerife", String(tenerife.totals.galerias.at(-1)?.year ?? tenerife.updated), tenerife.updated));
    avisos.push("En Tenerife el agua sale sobre todo de galerías y pozos: es un caudal en litros por segundo, no agua guardada, y el dato es de hace años.");
  }
  if (cities) {
    const own = cities.reservoirs.filter((r) => !lugar || nameKey(r.city) === lugar);
    datos.ceuta_y_melilla = {
      lectura: cities.updated,
      embalses: own.map((r) => ({ ciudad: r.city, nombre: r.name, agua_hm3: r.volume, capacidad_hm3: r.capacity, llenado_pct: r.percent })),
    };
    fuentes.push(cite("ceutaMelilla", cities.updated.slice(0, 10)));
    avisos.push("Los datos de Ceuta y Melilla son lecturas automáticas no contrastadas.");
  }
  return { datos, avisos: [...avisos, NO_DATA], fuentes, pagina: `${WEB}/embalses` };
}

// ── Weather, rivers and drought ─────────────────────────────────────────────

export async function lluvia(load: Load, { lugar }: { lugar?: string }): Promise<Answer> {
  const [week, year] = await Promise.all([load("lluvia"), load("lluvia-acumulada")]);
  const figure = ({ rain, normal }: Pick<RainFigure, "rain" | "normal">) => ({
    lluvia_mm: round(rain),
    normal_mm: round(normal),
    respecto_a_lo_normal_pct: percentOf(rain, normal),
  });
  const base = { semana_hasta: week.date, acumulado_desde: year.start, acumulado_hasta: year.date };
  const answer = (datos: object, extra: string[] = []): Answer => ({
    datos: { ...base, ...datos },
    avisos: [
      "Datos provisionales. Un milímetro es un litro por metro cuadrado.",
      `«Normal» es la media de las mismas fechas en los años anteriores, desde ${year.since}. En respecto_a_lo_normal_pct, 100 es lo normal.`,
      ...extra,
      NO_DATA,
    ],
    fuentes: [cite("lluvia", week.date)],
    pagina: `${WEB}/?capa=lluvia`,
  });
  if (!lugar) {
    return answer(
      {
        peninsula: { estaciones: year.peninsula.stations, desde_1_octubre: figure(year.peninsula) },
        zonas: year.zones.map((z) => ({ zona: z.zone, estaciones: z.stations, ...figure(z) })),
      },
      ["Las cifras de las zonas son las acumuladas desde el 1 de octubre. La media peninsular no incluye las islas, Ceuta ni Melilla. Para la lluvia de la semana, pide un lugar."],
    );
  }
  const zones = findByName(year.zones, zoneOfBasin(lugar), (z) => [z.zone]);
  const inZones = new Set(zones.map((z) => z.zone));
  const named = findByName(week.stations, lugar, (s) => [s.name]);
  const stations = zones.length ? week.stations.filter((s) => inZones.has(s.zone)) : named;
  // «Ceuta» is a zone and a station, but «Santa Cruz» only a station.
  if (!stations.length) {
    throw new QueryError(`No hay ninguna zona ni estación del boletín que se llame «${lugar}». Zonas: ${year.zones.map((z) => z.zone).join(", ")}. Estaciones: ${week.stations.map((s) => s.name).join(", ")}.`);
  }
  return answer({
    zonas: zones.map((z) => ({ zona: z.zone, estaciones: z.stations, desde_1_octubre: figure(z) })),
    estaciones: stations.map((s) => {
      const sinceOctober = year.stations.find((y) => y.id === s.id);
      return { estacion: s.name, zona: s.zone, semana: figure(s), desde_1_octubre: sinceOctober ? figure(sinceOctober) : null };
    }),
  });
}

export async function temperatura(load: Load, { lugar }: { lugar?: string }): Promise<Answer> {
  const { from, to, places } = await load("temperatura");
  const provinceOf = (code: string | null) => PROVINCES.find((p) => p.code === code);
  const names = (p: (typeof places)[number]) => {
    const province = provinceOf(p.code);
    return [p.name, ...(province ? provinceNames(province) : [])];
  };
  const found = lugar ? findByName(places, lugar, names) : places;
  if (!found.length) throw new QueryError(`No hay temperatura de «${lugar}». Lugares: ${places.map((p) => p.name).join(", ")}.`);
  return {
    datos: {
      desde: from,
      hasta: to,
      lugares: table(
        ["lugar", "provincia", "estacion", "temperatura_media_c", "normal_c", "diferencia_c"],
        found.map((p) => [p.name, provinceOf(p.code)?.name ?? null, p.station, p.temp, p.normal, difference(p.temp, p.normal)]),
      ),
    },
    avisos: ["Es la media de los siete días, no la temperatura de ahora ni una previsión. «Normal» es la de esos mismos días en 1991-2020.", NO_DATA],
    fuentes: [cite("temperatura", to)],
    pagina: `${WEB}/?capa=temperatura`,
  };
}

const RIVERS_LISTED = 40;

export async function rios(load: Load, { rio, cuenca }: { rio?: string; cuenca?: string }): Promise<Answer> {
  const { date, since, stations } = await load("rios");
  const zoneName = (zone: string) => zone || "Sin cuenca indicada";
  const zones = [...new Set(stations.map((s) => zoneName(s.zone)))];
  const zone = cuenca && oneByName("cuenca", zones, cuenca, (z) => [z]);
  const base = {
    avisos: [
      "Datos provisionales. Una estación sin dato no quiere decir que el río esté seco.",
      `«Normal» es la mediana de las mismas fechas desde ${since}. En respecto_a_lo_normal_pct, 100 es lo normal.`,
      "Si hay una presa justo encima, la estación mide lo que suelta el embalse, no lo que trae el río.",
    ],
    fuentes: [cite("rios", date)],
    pagina: `${WEB}/?capa=rios`,
  };
  if (!rio && !zone) {
    return {
      ...base,
      datos: {
        fecha: date,
        cuencas: zones.map((name) => {
          const own = stations.filter((s) => zoneName(s.zone) === name);
          const compared = own.filter((s) => s.flow !== null && s.normal !== null);
          return {
            cuenca: name,
            estaciones: own.length,
            sin_dato: own.filter((s) => s.flow === null).length,
            por_debajo_de_lo_normal: compared.filter((s) => s.flow! < s.normal!).length,
            por_encima_o_igual: compared.filter((s) => s.flow! >= s.normal!).length,
          };
        }),
      },
      avisos: [...base.avisos, "Es el resumen. Para ver los caudales, pide un río o una cuenca."],
    };
  }
  const own = zone ? stations.filter((s) => zoneName(s.zone) === zone) : stations;
  const byRiver = rio ? findByName(own, rio, (s) => [s.river]) : own;
  const found = rio && !byRiver.length ? findByName(own, rio, (s) => [s.place]) : byRiver;
  if (!found.length) throw new QueryError(`No hay ninguna estación de «${rio}»${zone ? ` en la cuenca ${zone}` : ""}. Ríos con dato: ${[...new Set(own.map((s) => s.river))].sort((a, b) => a.localeCompare(b, "es")).join(", ")}.`);
  const shown = found.slice(0, RIVERS_LISTED);
  return {
    ...base,
    datos: {
      fecha: date,
      encontradas: found.length,
      estaciones: table(
        ["rio", "lugar", "cuenca", "caudal_m3_s", "normal_m3_s", "respecto_a_lo_normal_pct", "presa_encima"],
        shown.map((s) => [s.river, s.place, s.zone || null, s.flow, s.normal, percentOf(s.flow, s.normal), s.dam]),
      ),
    },
    avisos: [...base.avisos, ...(shown.length < found.length ? [`Se muestran ${shown.length} de ${found.length}: acota por río.`] : []), NO_DATA],
  };
}

export async function sequia(load: Load, { cuenca }: { cuenca?: string }): Promise<Answer> {
  const [scarcity, groundwater] = await Promise.all([load("escasez"), load("subterraneas")]);
  const levels = (stations: typeof groundwater.stations) => ({
    piezometros: stations.length,
    bajo: stations.filter((s) => s.level === "bajo").length,
    normal: stations.filter((s) => s.level === "normal").length,
    alto: stations.filter((s) => s.level === "alto").length,
    sin_dato: stations.filter((s) => s.level === null).length,
  });
  const count = (units: { scenario: string }[]) =>
    Object.fromEntries(["normalidad", "prealerta", "alerta", "emergencia"].map((s) => [s, units.filter((u) => u.scenario === s).length]));
  const avisos = [
    "Es escasez: si hay agua para los usos de cada zona. No es sequía por falta de lluvia, que se mide aparte.",
    "Solo están las cuencas que gestiona el Estado, Ceuta y Melilla. Faltan las que gestionan las comunidades, como las internas de Cataluña, Galicia Costa o las andaluzas propias.",
  ];
  const fuentes = [cite("escasez", scarcity.date, scarcity.updated ?? undefined), cite("acuiferos", groundwater.month, groundwater.updated ?? undefined)];
  const pagina = `${WEB}/embalses`;
  if (!cuenca) {
    return {
      datos: {
        escasez: {
          fecha: scarcity.date,
          unidades: scarcity.count,
          cuencas: scarcity.districts.map((d) => ({ cuenca: d.name, ...count(d.units) })),
        },
        acuiferos: { mes: groundwater.month, ...levels(groundwater.stations) },
      },
      avisos,
      fuentes,
      pagina,
    };
  }
  const district = oneByName("cuenca", scarcity.districts, cuenca, (d) => [d.name]);
  const stations = groundwater.stations.filter((s) => s.basin === district.name);
  return {
    datos: {
      cuenca: district.name,
      escasez: {
        fecha: scarcity.date,
        ...count(district.units),
        unidades: table(["unidad", "escenario", "indice"], district.units.map((u) => [u.name, u.scenario, u.index])),
      },
      acuiferos: {
        mes: groundwater.month,
        ...levels(stations),
        puntos: table(
          ["punto", "provincia", "acuifero", "nivel", "tendencia", "percentil"],
          stations.map((s) => [s.name ?? s.code, s.province, s.aquifer, s.level, s.trend, s.percentile]),
        ),
      },
    },
    avisos: [
      ...avisos,
      "El índice va de 0 a 1: cuanto más bajo, menos agua para sus usos. El percentil dice qué parte de las medidas de siempre están por debajo de la de este mes.",
      ...(stations.length ? [] : ["El Ministerio no publica piezómetros de referencia de esta cuenca."]),
      NO_DATA,
    ],
    fuentes,
    pagina,
  };
}

// ── Prices, work and roads ──────────────────────────────────────────────────

const FUELS: Record<Fuel, string> = { g95: "gasolina_95", goa: "diesel" };

export async function carburantes(load: Load, { provincia, dias }: { provincia?: string; dias: number }): Promise<Answer> {
  const province = provincia ? findProvince(provincia) : undefined;
  const [prices, cheapest, history] = await Promise.all([
    load("carburantes"),
    province ? load("carburantes-gasolineras") : null,
    dias ? load("carburantes-historico") : null,
  ]);
  const averages = (a: FuelAverages | undefined) =>
    a
      ? {
          gasolina_95: { precio_medio_eur_l: a.g95, hace_una_semana_eur_l: a.g95Week ?? null, gasolineras: a.g95Stations },
          diesel: { precio_medio_eur_l: a.goa, hace_una_semana_eur_l: a.goaWeek ?? null, gasolineras: a.goaStations },
        }
      : null;
  const series = history && (province ? history.provinces[province.code] : history.spain);
  const stations = province && cheapest?.provinces[province.code];
  return {
    datos: {
      ambito: province?.name ?? "España",
      fecha: prices.date,
      hora_peninsular: prices.time,
      ...averages(province ? prices.provinces[province.code] : prices.spain),
      ...(stations && {
        mas_baratas: Object.fromEntries(
          (Object.keys(FUELS) as Fuel[]).map((fuel) => [
            FUELS[fuel],
            stations[fuel].map((s) => ({ precio_eur_l: s.price, gasolinera: s.name, direccion: s.address, municipio: s.town })),
          ]),
        ),
        ...(cheapest && cheapest.date !== prices.date && { mas_baratas_fecha: cheapest.date }),
      }),
      ...(!province && {
        provincias: table(
          ["provincia", "gasolina_95_eur_l", "diesel_eur_l"],
          PROVINCES.map((p) => [p.name, prices.provinces[p.code]?.g95 ?? null, prices.provinces[p.code]?.goa ?? null]),
        ),
      }),
      ...(history && series && {
        evolucion: table(["fecha", "gasolina_95_eur_l", "diesel_eur_l"], history.dates.map((date, i) => [date, series.g95[i], series.goa[i]]).slice(-dias)),
      }),
    },
    avisos: [
      "Los precios cambian durante el día: son los de una lectura, y hay que confirmarlos en la gasolinera. No incluyen descuentos.",
      "Gasolina 95 E5 y gasóleo A. Las medias son de las gasolineras abiertas al público, sin ponderar por ventas.",
      "Canarias, Ceuta y Melilla tienen otros impuestos: sus precios no se comparan igual.",
      NO_DATA,
    ],
    fuentes: [cite("carburantes", prices.date)],
    pagina: `${WEB}/carburantes${province ? `/${provinceSlug(province.name)}` : ""}`,
  };
}

export async function paro(load: Load, { provincia, meses }: { provincia?: string; meses: number }): Promise<Answer> {
  const province = provincia ? findProvince(provincia) : undefined;
  const [registered, epa, affiliates] = await Promise.all([load("paro-registrado"), load("paro-provincias"), load("afiliados")]);
  const own = (data: MonthlyByProvince) => (province ? data.provinces[province.code] : data.spain) ?? [];
  const latest = (data: MonthlyByProvince) => {
    const values = own(data);
    const at = (back: number) => values[data.months.length - 1 - back] ?? null;
    return { mes: data.months.at(-1), personas: at(0), cambio_mes: difference(at(0), at(1), 0), cambio_un_ano: difference(at(0), at(12), 0) };
  };
  const series = (data: MonthlyByProvince) => table(["mes", "personas"], data.months.map((month, i) => [month, own(data)[i] ?? null]).slice(-meses));
  const last = (data: MonthlyByProvince, code: string) => data.provinces[code]?.[data.months.length - 1] ?? null;
  return {
    datos: {
      ambito: province?.name ?? "España",
      paro_registrado: { ...latest(registered), ...(meses > 1 && { serie: series(registered) }) },
      tasa_de_paro_epa: { trimestre: epa.period, pct: (province ? epa.rates[province.code] : epa.spain) ?? null },
      afiliados: { ...latest(affiliates), ...(meses > 1 && { serie: series(affiliates) }) },
      ...(!province && {
        provincias: table(
          ["provincia", "paro_registrado", "tasa_de_paro_epa_pct", "afiliados"],
          PROVINCES.map((p) => [p.name, last(registered, p.code), epa.rates[p.code] ?? null, last(affiliates, p.code)]),
        ),
      }),
    },
    avisos: [
      "El paro registrado cuenta a los apuntados en las oficinas de empleo. La tasa de la EPA sale de una encuesta: es el porcentaje de quienes quieren trabajar y no tienen empleo. No miden lo mismo.",
      "La tasa de la EPA tiene más margen de error en las provincias pequeñas, sobre todo en Ceuta y Melilla.",
      "Los afiliados son la media del mes. Las cifras no están corregidas de las subidas y bajadas de cada temporada: compara con el mismo mes de otro año.",
      NO_DATA,
    ],
    fuentes: [
      cite("paro", registered.months.at(-1)!, registered.updated),
      cite("epa", epa.period),
      cite("afiliados", affiliates.months.at(-1)!, affiliates.updated),
    ],
    pagina: `${WEB}/paro${province ? `/${provinceSlug(province.name)}` : ""}`,
  };
}

export const ROAD_SERIES = ["meses", "anos"] as const;
export type RoadSeries = (typeof ROAD_SERIES)[number];
const ROAD_YEARS = 10;

export async function trafico(load: Load, { provincia, serie }: { provincia?: string; serie?: RoadSeries }): Promise<Answer> {
  const province = provincia ? findProvince(provincia) : undefined;
  if (province && serie === "meses") throw new QueryError("La serie por meses solo está para toda España. Por provincia puedes pedir «anos».");
  const data = await load("trafico");
  const own = province ? data.provinces[province.code] : data.spain;
  const yearbook = province ? data.provinces[province.code]?.yearbook : data.yearbook;
  const toDate = (value: YearToDate | undefined) => ({ este_ano: value?.current ?? null, ano_anterior: value?.previous ?? null });
  const years = Object.keys(data.months).sort().slice(-ROAD_YEARS);
  return {
    datos: {
      ambito: province?.name ?? "España",
      en_lo_que_va_de_ano: {
        ano: data.year,
        hasta: data.until,
        fallecidos: toDate(own?.deaths),
        accidentes_mortales: toDate(own?.fatalCrashes),
        heridos_hospitalizados: toDate(own?.hospitalized),
      },
      ultimo_anuario: { ano: data.yearbook.year, fallecidos: yearbook?.deaths.at(-1) ?? null, accidentes_con_victimas: yearbook?.crashes.at(-1) ?? null },
      ...(!province && !serie && {
        provincias: table(
          ["provincia", "fallecidos_este_ano", "fallecidos_ano_anterior"],
          PROVINCES.map((p) => [p.name, data.provinces[p.code]?.deaths.current ?? null, data.provinces[p.code]?.deaths.previous ?? null]),
        ),
      }),
      ...(serie === "meses" && {
        fallecidos_por_mes: table(["ano", ..."ene feb mar abr may jun jul ago sep oct nov dic".split(" ")], years.map((year) => [Number(year), ...Array.from({ length: 12 }, (_, i) => data.months[year][i] ?? null)])),
      }),
      ...(serie === "anos" && {
        anuario: table(["ano", "fallecidos", "accidentes_con_victimas"], data.yearbook.years.map((year, i) => [year, yearbook?.deaths[i] ?? null, yearbook?.crashes[i] ?? null])),
      }),
    },
    avisos: [
      `Lo que va de año es provisional: cuenta solo las carreteras (no las calles) y a quienes mueren en las 24 horas siguientes. «ano_anterior» es hasta el mismo día.`,
      "El anuario es definitivo y cuenta todas las vías, también las calles, y a quienes mueren en los 30 días siguientes. No se puede comparar con lo que va de año.",
      ...(serie === "meses" ? [`Los meses son de carreteras y a 24 horas. Son provisionales los de ${data.provisional.join(", ")}, y el último mes puede ir a medias (hasta el ${day(data.until)}).`] : []),
      NO_DATA,
    ],
    fuentes: [cite("trafico", data.until), cite("traficoAnuario", String(data.yearbook.year))],
    pagina: `${WEB}/trafico`,
  };
}

// ── Economy, airports and earthquakes ───────────────────────────────────────

export const INDICATOR_IDS = INE_INDICATORS.map((i) => i.id) as [string, ...string[]];

export async function indicadores(load: Load, { indicador, ultimos }: { indicador?: string; ultimos: number }): Promise<Answer> {
  const data = await load("indicadores");
  const value = (raw: number | null | undefined, { scale = 1, decimals }: (typeof INE_INDICATORS)[number]) =>
    raw === null || raw === undefined ? null : round(raw * scale, decimals);
  const base = { pagina: `${WEB}/indicadores` };
  if (!indicador) {
    const periods: string[] = [];
    const datos = INE_INDICATORS.map((indicator) => ({
      indicador: indicator.id,
      nombre: indicator.title,
      unidad: indicator.unit,
      ultimo: indicator.series.map(({ cod, label }) => {
        const last = data[cod]?.at(-1);
        if (last) periods.push(last[0]);
        return { serie: label, periodo: last?.[0] ?? null, valor: value(last?.[1], indicator) };
      }),
    }));
    return {
      ...base,
      datos,
      avisos: ["Cada indicador tiene su propio periodo. Para ver su evolución, pide el indicador.", "El Euríbor y el tipo medio de las hipotecas no están aquí: ver buscar_datos.", NO_DATA],
      fuentes: [cite("ine", "el periodo de cada indicador")],
    };
  }
  const indicator = INE_INDICATORS.find((i) => i.id === indicador);
  if (!indicator) throw new QueryError(`No hay ningún indicador «${indicador}». Los que hay: ${INDICATOR_IDS.join(", ")}.`);
  const columns = indicator.series.map(({ cod }) => new Map(data[cod] ?? []));
  const periods = [...new Set(columns.flatMap((c) => [...c.keys()]))].sort();
  if (!periods.length) throw new QueryError(`Ahora no hay datos de «${indicador}».`);
  return {
    ...base,
    datos: {
      indicador: indicator.id,
      nombre: indicator.title,
      descripcion: indicator.description,
      unidad: indicator.unit,
      serie: table(["periodo", ...indicator.series.map((s) => s.label)], periods.slice(-ultimos).map((period) => [period, ...columns.map((c) => value(c.get(period), indicator))])),
    },
    avisos: ["El INE puede revisar los últimos datos.", NO_DATA],
    fuentes: [{ ...cite("ine", periods.at(-1)!), conjunto: indicator.source }],
  };
}

export async function aeropuertos(load: Load, { aeropuerto }: { aeropuerto?: string }): Promise<Answer> {
  const { month, previousMonth, updated, total, airports } = await load("aeropuertos");
  const found = aeropuerto ? findByName(airports, aeropuerto, (a) => [a.name, a.code]) : airports;
  if (!found.length) throw new QueryError(`No hay ningún aeropuerto «${aeropuerto}». Los que hay: ${airports.map((a) => a.name).join(", ")}.`);
  return {
    datos: {
      mes: month,
      mes_comparado: previousMonth,
      ...(!aeropuerto && { total: { aeropuertos: airports.length, pasajeros: total.passengers, un_ano_antes: total.previous, cambio_pct: total.change } }),
      aeropuertos: table(["aeropuerto", "codigo_icao", "pasajeros", "un_ano_antes", "cambio_pct"], found.map((a) => [a.name, a.code, a.passengers, a.previous, a.change])),
    },
    avisos: ["Pasajeros a bordo, de llegada y de salida: un viaje entre dos aeropuertos españoles cuenta en los dos.", "Solo están los principales aeropuertos, y el dato llega con varios meses de retraso.", NO_DATA],
    fuentes: [cite("aeropuertos", month, updated)],
    pagina: `${WEB}/?capa=aeropuertos`,
  };
}

export const QUAKE_DAYS = [3, 10, 30] as const;
export type QuakeDays = (typeof QUAKE_DAYS)[number];

export async function terremotos(
  load: Load,
  { dias, magnitud_minima, lugar, limite }: { dias: QuakeDays; magnitud_minima: number; lugar?: string; limite: number },
  now = Date.now(),
): Promise<Answer> {
  const data = await load("terremotos");
  const all = data.windows[dias]?.earthquakes;
  if (!all) throw new QueryError(`La copia no tiene los terremotos de ${dias} días. Prueba con ${Object.keys(data.windows).join(" o ")}.`);
  const strong = all.filter((q) => magnitud_minima <= 0 || (q.magnitude !== null && q.magnitude >= magnitud_minima));
  const found = (lugar ? strong.filter((q) => nameKey(q.place).includes(nameKey(lugar))) : strong).sort((a, b) => b.timestamp - a.timestamp);
  const row = (q: (typeof all)[number]) => [q.time.slice(0, 16) + "Z", q.magnitude, q.depthKm, q.place, q.intensity, round(q.lat, 2), round(q.lon, 2)];
  const strongest = found.reduce<(typeof all)[number] | null>((a, q) => (q.magnitude !== null && (a === null || q.magnitude > a.magnitude!) ? q : a), null);
  const age = Math.max(0, Math.floor((now - Date.parse(data.updated)) / 86_400_000));
  const columns = ["hora_utc", "magnitud", "profundidad_km", "lugar", "intensidad", "lat", "lon"];
  return {
    datos: {
      copia_del: data.updated,
      dias_contados_hasta_la_copia: dias,
      encontrados: found.length,
      mayor: strongest && table(columns, [row(strongest)]),
      mas_recientes: table(columns, found.slice(0, limite).map(row)),
    },
    avisos: [
      `NO es en directo: es una copia del ${day(data.updated)}${age ? `, de hace ${age} ${age === 1 ? "día" : "días"}` : ""}. Lo que haya pasado después no está. Para lo último, ${SOURCES.terremotos.url}`,
      "Datos provisionales. El lugar es el que escribe el IGN: al final suele llevar la abreviatura de la provincia.",
      ...(found.length > limite ? [`Se muestran los ${limite} más recientes de ${found.length}: sube la magnitud mínima para acotar.`] : []),
      NO_DATA,
    ],
    fuentes: [cite("terremotos", data.updated.slice(0, 10))],
    pagina: `${WEB}/?capa=terremotos`,
  };
}

// ── The catalogue ───────────────────────────────────────────────────────────

/** Words that say nothing of the subject. */
const EMPTY_WORDS = new Set("a al con cual cuales cuanta cuanto cuantos de del donde el en es esta hay la las lo los para por que se sobre un una y dato datos espana".split(" "));

export function buscarDatos({ texto }: { texto?: string }): Answer {
  const words = texto ? nameKey(texto).split(" ").filter((w) => w.length > 2 && !EMPTY_WORDS.has(w)) : [];
  // «embalse» finds «embalses», and «terremotos», «terremoto».
  const stem = (word: string) => word.replace(/(es|s)$/, "");
  const score = (...texts: string[]) => {
    const text = nameKey(texts.join(" "));
    return words.filter((w) => text.includes(stem(w))).length;
  };
  const rank = <T extends { tema: string; palabras: string }>(items: readonly T[], more: (item: T) => string) =>
    items
      .map((item) => ({ item, points: score(item.tema, item.palabras, more(item)) }))
      .filter(({ points }) => !words.length || points > 0)
      .sort((a, b) => b.points - a.points)
      .map(({ item }) => item);
  const found = rank(CATALOGUE, (e) => `${e.contiene} ${e.herramienta}`);
  const excluded = rank(EXCLUDED, () => "");
  const nothing = !found.length && !excluded.length;
  const shown = nothing ? CATALOGUE : found;
  const ids = [...new Set(shown.flatMap((e) => e.fuentes))];
  return {
    datos: {
      conjuntos: shown.map(({ tema, herramienta, contiene, frecuencia, pagina }) => ({ tema, herramienta, contiene, se_actualiza: frecuencia, pagina: `${WEB}${pagina}` })),
      fuera_de_este_servidor: (nothing ? EXCLUDED : excluded).map(({ tema, motivo, pagina }) => ({ tema, motivo, pagina: `${WEB}${pagina}` })),
    },
    avisos: [
      ...(nothing ? [`No hay nada sobre «${texto}». Esto es todo lo que hay.`] : []),
      "Esto es el índice. La fecha de cada dato la da la herramienta que lo devuelve.",
    ],
    // Without the text to cite them, which comes with the figures.
    fuentes: ids.map((id) => SOURCES[id]).map(({ organismo, conjunto, licencia, url }) => ({ organismo, conjunto, licencia, url })),
    pagina: `${WEB}/catalogo`,
  };
}
