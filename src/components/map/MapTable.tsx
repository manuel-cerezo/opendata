import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { SourceNote } from "@/components/map/AirportLayer";
import { QuakeNotices, QuakeSourceNote, QuakeWindowPicker } from "@/components/map/EarthquakeLayer";
import { Waiting } from "@/components/map/MapPanel";
import { FooterCell, SortableTable, type Column } from "@/components/map/SortableTable";
import { CHANGE_CLASSES, changeClass, formatChange as formatPercent, formatMonth } from "@/lib/airports";
import type { Airport } from "@/lib/api/aeropuertos";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import type { RainStation } from "@/lib/api/pluviometros";
import type { RiverStation } from "@/lib/api/rios";
import type { TemperaturePlace } from "@/lib/api/temperatura";
import type { Earthquake, EarthquakeWindow, EarthquakeWindowDays } from "@/lib/api/terremotos";
import { basinChanges, basinPath, fillPercent, formatChange, formatVolume, groupByBasin, type Basin } from "@/lib/embalses";
import {
  formatDepth,
  formatMagnitude,
  formatQuakeTime,
  quakeColor,
  resolveWindow,
  updatedLabel,
  windowOf,
} from "@/lib/earthquakes";
import { formatDate, formatNumber } from "@/lib/format";
import { fuelColumns } from "@/components/carburantes/fuelColumns";
import { formatPrice, fuelProvinces, pricesWhen } from "@/lib/carburantes";
import { useAffiliates, useAirports, useEarthquakes, useFuelPrices, useRegisteredUnemployment, useReservoirs, useRiverFlow, useUnemploymentMap, useWeeklyRain, useWeeklyTemperature } from "@/lib/queries";
import { DAM_COLOR, damLabel, diamond, FLOW_CLASSES, flowClass, formatFlow } from "@/lib/riverFlow";
import { monthAndYear } from "@/lib/unemployment";
import { ParoFooter, paroColumns, paroRows } from "@/components/paro/paroColumns";
import { formatMm, RAIN_CLASSES, rainClass } from "@/lib/weeklyRain";
import { difference, formatDifference, formatTemp, TEMPERATURE_CLASSES, temperatureClass, temperatureWeek } from "@/lib/temperature";
import { temperatureSource } from "@/components/map/TemperatureLayer";

// The data of each layer of the map in a table, for screen readers, keyboards
// and whoever prefers figures to circles.

export type MapTableLayer = "agua" | "paro" | "carburantes" | "lluvia" | "temperatura" | "rios" | "aeropuertos" | "terremotos";
type OtherTableLayer = Exclude<MapTableLayer, "terremotos">;

export const MAP_TABLE_ID = "tabla-del-mapa";

const TITLES: Record<MapTableLayer, string> = {
  agua: "Agua embalsada por cuencas",
  paro: "Paro por provincias",
  carburantes: "Precio de la gasolina y el diésel por provincias",
  lluvia: "Lluvia de la semana por estaciones",
  temperatura: "Temperatura de la semana por capitales",
  rios: "Caudal de los ríos por estaciones",
  aeropuertos: "Pasajeros por aeropuerto",
  terremotos: "Terremotos de los últimos días",
};

const LINK = "underline underline-offset-2 hover:text-accent";

interface Props {
  layer: MapTableLayer;
  open: boolean;
  onClose: () => void;
  /** Only for a second table in the same page. */
  id?: string;
  /** Periodo de la capa de terremotos, compartido con su mapa. */
  quakeDays?: EarthquakeWindowDays;
  onQuakeDaysChange?: (days: EarthquakeWindowDays) => void;
}

/**
 * Over the map, beside the legend; the whole map on phones. Hidden rather than
 * removed when closed, so that its HTML is prerendered with the page.
 */
export function MapTable({ layer, open, onClose, id = MAP_TABLE_ID, quakeDays = 3, onQuakeDaysChange }: Props) {
  const titleId = `${id}-titulo`;
  const panel = useRef<HTMLElement>(null);
  // Further down in the page than the button that opens it: take the focus there.
  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  const Body = { agua: WaterTable, paro: UnemploymentTable, carburantes: FuelTable, lluvia: RainTable, temperatura: TemperatureTable, rios: RiverTable, aeropuertos: AirportTable }[
    layer as OtherTableLayer
  ];
  return (
    <section
      ref={panel}
      id={id}
      hidden={!open}
      tabIndex={-1}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
      }}
      className="absolute inset-0 z-20 flex flex-col bg-background text-foreground md:inset-auto md:top-5 md:right-5 md:bottom-5 md:w-[min(44rem,calc(100%-19.75rem))] md:rounded-md md:border md:border-border-strong"
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-1">
        <h2 id={titleId} className="text-2xl leading-tight">
          {TITLES[layer]}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar la tabla"
          className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 px-2 font-semibold text-accent underline underline-offset-3"
        >
          Cerrar
        </button>
      </div>
      {layer === "terremotos" ? (
        <EarthquakeTable title={TITLES[layer]} days={quakeDays} onDaysChange={onQuakeDaysChange} />
      ) : (
        <Body title={TITLES[layer]} />
      )}
    </section>
  );
}

/** Says what the table is to screen readers, which don't see the heading above it. */
function Caption({ title, children }: { title: string; children: ReactNode }) {
  return (
    <span className="block text-xs leading-relaxed font-normal text-muted">
      <span className="sr-only">{title}. </span>
      {children}
    </span>
  );
}

function Loading({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <div className="px-4 py-3">
      <Waiting error={error} onRetry={onRetry} />
    </div>
  );
}

/** The colour of the map for that row, beside its words. */
function Dot({ color, diamond: isDiamond = false }: { color: string; diamond?: boolean }) {
  return (
    <svg viewBox="0 0 12 12" className="mr-1.5 inline-block w-3 shrink-0 align-[-1px]" aria-hidden="true">
      {isDiamond ? (
        <path d={diamond(6, 6, 4.4)} fill={color} stroke="var(--sv-foreground)" strokeOpacity={0.6} strokeLinejoin="round" />
      ) : (
        <circle cx="6" cy="6" r="5" fill={color} stroke="var(--sv-foreground)" strokeOpacity={0.6} />
      )}
    </svg>
  );
}

const NO_DATA = <span className="text-muted">sin dato</span>;

type BasinRow = Basin & { week: number | null };

const WATER_COLUMNS: Column<BasinRow>[] = [
  {
    key: "name",
    label: "Cuenca",
    value: (b) => b.name,
    render: (b) => (
      <Link to={basinPath(b.name)} className={LINK}>
        {b.name}
      </Link>
    ),
  },
  { key: "percent", label: "Lleno", numeric: true, value: (b) => fillPercent(b), render: (b) => `${Math.round(fillPercent(b))} %` },
  { key: "water", label: "Agua", numeric: true, value: (b) => b.water, render: (b) => `${formatVolume(b.water)} hm³` },
  { key: "capacity", label: "Capacidad", numeric: true, value: (b) => b.capacity, render: (b) => `${formatVolume(b.capacity)} hm³` },
  {
    key: "week",
    label: "En la semana",
    numeric: true,
    value: (b) => b.week,
    render: (b) => (b.week === null ? NO_DATA : formatChange(b.week)),
  },
];

export function WaterTable({ title }: { title: string }) {
  const { data, isError, error, refetch } = useReservoirs();
  if (!data) return <Loading error={isError ? error.message : null} onRetry={() => refetch()} />;
  const rows = groupByBasin(data.reservoirs).map((b) => ({ ...b, week: basinChanges(b).week }));
  const { totals } = data;
  return (
    <>
      <SortableTable
        caption={
          <Caption title={title}>
            Fuente: MITECO, boletín hidrológico del {formatDate(data.date)}. Datos provisionales. «En la semana» es lo
            que ha subido o bajado desde el boletín anterior.
          </Caption>
        }
        columns={WATER_COLUMNS}
        rows={rows}
        rowKey={(b) => b.name}
        initialSort={{ column: "capacity", direction: "descending" }}
        footer={
          <tr>
            <FooterCell first>Península</FooterCell>
            <FooterCell numeric>{Math.round(fillPercent(totals))} %</FooterCell>
            <FooterCell numeric>{formatVolume(totals.water)} hm³</FooterCell>
            <FooterCell numeric>{formatVolume(totals.capacity)} hm³</FooterCell>
            <FooterCell numeric>{totals.weekChange === null ? NO_DATA : formatChange(totals.weekChange)}</FooterCell>
          </tr>
        }
      />
      <p className="border-t border-border px-4 py-2 text-xs leading-relaxed text-muted">
        Las islas, Ceuta y Melilla no salen en el boletín semanal, así que no están en la tabla. Están aparte en{" "}
        <Link to="/embalses" className={LINK}>
          la página de los embalses
        </Link>
        .
      </p>
    </>
  );
}

export function UnemploymentTable({ title }: { title: string }) {
  const rates = useUnemploymentMap();
  const registered = useRegisteredUnemployment();
  // The affiliates add two columns when they arrive; the table doesn't wait for them.
  const affiliates = useAffiliates().data;
  if (!rates.data || !registered.data) {
    const failed = rates.isError ? rates : registered.isError ? registered : null;
    return (
      <Loading
        error={failed?.error?.message ?? null}
        onRetry={() => {
          void rates.refetch();
          void registered.refetch();
        }}
      />
    );
  }
  const { months } = registered.data;
  const epa = rates.data;
  const rows = paroRows(registered.data, epa, affiliates);
  const last = months.at(-1) ?? null;
  return (
    <SortableTable
      caption={
        <Caption title={title}>
          Paro registrado: SEPE, {last ? monthAndYear(last) : ""}, con su cambio frente al mes anterior y al mismo mes del año
          anterior. Cuenta cada mes a quien está apuntado sin trabajo en las oficinas de empleo. Tasa de paro: INE, Encuesta de
          Población Activa, {formatEuroPeriod(epa.period)}, una encuesta trimestral. «Frente a la media» son los puntos por
          encima o por debajo de la de España.
          {affiliates && (
            <>
              {" "}
              Afiliados: Seguridad Social, media de {monthAndYear(affiliates.months.at(-1)!)}, con su cambio frente al mismo mes
              del año anterior.
            </>
          )}
        </Caption>
      }
      columns={paroColumns(last, affiliates ? (affiliates.months.at(-1) ?? null) : undefined)}
      rows={rows}
      rowKey={(p) => p.code}
      initialSort={{ column: "name", direction: "ascending" }}
      footer={<ParoFooter registered={registered.data} rates={epa} affiliates={affiliates} />}
    />
  );
}

export function FuelTable({ title }: { title: string }) {
  const { data, isError, error, refetch } = useFuelPrices();
  if (!data) return <Loading error={isError ? error.message : null} onRetry={() => refetch()} />;
  const { spain } = data;
  return (
    <SortableTable
      caption={
        <Caption title={title}>
          Precio medio por litro el {pricesWhen(data.date, data.time)}. «Frente a España» son los céntimos de más o de
          menos que la media. Fuente: Ministerio para la Transición Ecológica, {data.source.license}.
        </Caption>
      }
      columns={fuelColumns(spain)}
      rows={fuelProvinces(data)}
      rowKey={(p) => p.code}
      initialSort={{ column: "name", direction: "ascending" }}
      footer={
        <tr>
          <FooterCell first>España</FooterCell>
          <FooterCell numeric>{spain.g95 === null ? NO_DATA : `${formatPrice(spain.g95)} €`}</FooterCell>
          <FooterCell />
          <FooterCell numeric>{spain.goa === null ? NO_DATA : `${formatPrice(spain.goa)} €`}</FooterCell>
          <FooterCell />
        </tr>
      }
    />
  );
}

/** Position in the legend, to sort from less to more than usual. */
const rainOrder = (s: RainStation) => {
  const key = rainClass(s);
  return key ? RAIN_CLASSES.findIndex((c) => c.key === key) : null;
};

const RAIN_COLUMNS: Column<RainStation>[] = [
  { key: "name", label: "Estación", value: (s) => s.name },
  { key: "zone", label: "Cuenca", value: (s) => s.zone },
  { key: "rain", label: "Lluvia", numeric: true, value: (s) => s.rain, render: (s) => formatMm(s.rain) },
  {
    key: "normal",
    label: "Lo normal",
    numeric: true,
    value: (s) => s.normal,
    render: (s) => (s.normal === null ? NO_DATA : formatMm(s.normal)),
  },
  {
    key: "class",
    label: "Frente a lo normal",
    value: rainOrder,
    render: (s) => {
      const c = RAIN_CLASSES.find(({ key }) => key === rainClass(s));
      return c ? (
        <span className="whitespace-nowrap">
          <Dot color={c.color} />
          {c.label}
        </span>
      ) : (
        NO_DATA
      );
    },
  },
];

export function RainTable({ title }: { title: string }) {
  const { data, isError, error, refetch } = useWeeklyRain();
  if (!data) return <Loading error={isError ? error.message : null} onRetry={() => refetch()} />;
  return (
    <SortableTable
      caption={
        <Caption title={title}>
          Litros por metro cuadrado en la última semana. Fuente: MITECO, boletín hidrológico del{" "}
          {formatDate(data.date)}. Datos provisionales. Lo normal es la media de esas fechas desde {data.since}.
        </Caption>
      }
      columns={RAIN_COLUMNS}
      rows={data.stations}
      rowKey={(s) => s.id}
      initialSort={{ column: "rain", direction: "descending" }}
    />
  );
}

const TEMPERATURE_COLUMNS: Column<TemperaturePlace>[] = [
  { key: "name", label: "Lugar", value: (p) => p.name },
  { key: "station", label: "Estación", value: (p) => p.station },
  {
    key: "temp",
    label: "Media",
    numeric: true,
    value: (p) => p.temp,
    render: (p) => (p.temp === null ? NO_DATA : formatTemp(p.temp)),
  },
  {
    key: "normal",
    label: "Lo normal",
    numeric: true,
    value: (p) => (p.temp === null ? null : p.normal),
    render: (p) => (p.temp === null || p.normal === null ? NO_DATA : formatTemp(p.normal)),
  },
  {
    key: "difference",
    label: "Diferencia",
    numeric: true,
    value: difference,
    render: (p) => {
      const d = difference(p);
      const c = TEMPERATURE_CLASSES.find(({ key }) => key === temperatureClass(p));
      return d === null || !c ? (
        NO_DATA
      ) : (
        <span className="whitespace-nowrap">
          <Dot color={c.color} />
          {formatDifference(d)} °C
        </span>
      );
    },
  },
];

export function TemperatureTable({ title }: { title: string }) {
  const { data, isError, error, refetch } = useWeeklyTemperature();
  if (!data) return <Loading error={isError ? error.message : null} onRetry={() => refetch()} />;
  return (
    <SortableTable
      caption={
        <Caption title={title}>
          Temperatura media {temperatureWeek(data)} en cada capital de provincia y en las islas, frente a lo normal de
          esos días. {temperatureSource(data)}
        </Caption>
      }
      columns={TEMPERATURE_COLUMNS}
      rows={data.places}
      rowKey={(p) => p.id}
      initialSort={{ column: "difference", direction: "descending" }}
    />
  );
}

const flowOrder = (s: RiverStation) => {
  // The stations below a dam go after the rest: their flow is up to the reservoir.
  if (s.dam) return FLOW_CLASSES.length;
  const key = flowClass(s);
  return key ? FLOW_CLASSES.findIndex((c) => c.key === key) : null;
};

const RIVER_COLUMNS: Column<RiverStation>[] = [
  { key: "place", label: "Estación", value: (s) => s.place },
  { key: "river", label: "Río", value: (s) => s.river },
  { key: "zone", label: "Cuenca", value: (s) => s.zone },
  {
    key: "flow",
    label: "Caudal",
    numeric: true,
    value: (s) => s.flow,
    render: (s) => (s.flow === null ? NO_DATA : formatFlow(s.flow)),
  },
  {
    key: "normal",
    label: "Lo normal",
    numeric: true,
    value: (s) => s.normal,
    render: (s) => (s.normal === null ? NO_DATA : formatFlow(s.normal)),
  },
  {
    key: "class",
    label: "Frente a lo normal",
    value: flowOrder,
    render: (s) => {
      if (s.dam) {
        return (
          <span className="whitespace-nowrap">
            <Dot color={DAM_COLOR} diamond />
            {damLabel(s.dam)}
          </span>
        );
      }
      const c = FLOW_CLASSES.find(({ key }) => key === flowClass(s));
      return c ? (
        <span className="whitespace-nowrap">
          <Dot color={c.color} />
          {c.label}
        </span>
      ) : (
        NO_DATA
      );
    },
  },
];

export function RiverTable({ title }: { title: string }) {
  const { data, isError, error, refetch } = useRiverFlow();
  if (!data) return <Loading error={isError ? error.message : null} onRetry={() => refetch()} />;
  return (
    <SortableTable
      caption={
        <Caption title={title}>
          Metros cúbicos por segundo. Fuente: MITECO, boletín hidrológico del {formatDate(data.date)}. Datos
          provisionales. Lo normal es la mediana de esas fechas desde {data.since}. Las estaciones «bajo la presa» miden
          lo que suelta el embalse, no lo que trae el río.
        </Caption>
      }
      columns={RIVER_COLUMNS}
      rows={data.stations}
      rowKey={(s) => s.id}
      initialSort={{ column: "flow", direction: "descending" }}
    />
  );
}

const QUAKE_COLUMNS: Column<Earthquake>[] = [
  {
    key: "time",
    label: "Fecha y hora (UTC)",
    value: (q) => q.timestamp,
    render: (q) => <span className="whitespace-nowrap">{formatQuakeTime(q.time)}</span>,
  },
  {
    key: "magnitude",
    label: "Magnitud",
    numeric: true,
    value: (q) => q.magnitude,
    render: (q) => (
      <span className="whitespace-nowrap">
        <Dot color={quakeColor(q.magnitude)} />
        {formatMagnitude(q.magnitude)}
      </span>
    ),
  },
  {
    key: "depth",
    label: "Profundidad",
    numeric: true,
    value: (q) => q.depthKm,
    render: (q) => formatDepth(q.depthKm),
  },
  { key: "place", label: "Lugar", value: (q) => q.place },
];

function quakeEmptyMessage(window: EarthquakeWindow | null, days: EarthquakeWindowDays | null): string {
  if (!window) return `La fuente del IGN no incluye la ventana de ${days ?? "—"} días.`;
  if (window.counts.source === 0) {
    return "El IGN no devuelve ahora mismo datos de terremotos para este periodo. Eso no significa que no haya habido terremotos: puede tratarse de un fallo de la fuente.";
  }
  return `En los datos del IGN de este periodo no figura ningún sismo con fecha y coordenadas válidas dentro de España y su entorno. Eso no permite asegurar que no haya habido terremotos.`;
}

export function EarthquakeTable({
  title,
  days,
  onDaysChange,
}: {
  title: string;
  days: EarthquakeWindowDays;
  onDaysChange?: (days: EarthquakeWindowDays) => void;
}) {
  const { data, isError, error, refetch } = useEarthquakes();
  if (!data) return <Loading error={isError ? error.message : null} onRetry={() => refetch()} />;
  const shownDays = resolveWindow(data.windows, days);
  const window = windowOf(data, shownDays);
  const earthquakes = window?.earthquakes ?? [];
  return (
    <>
      <div className="px-4 pb-2">
        <QuakeWindowPicker windows={data.windows} days={shownDays ?? days} onChange={onDaysChange} />
        <QuakeNotices data={data} days={shownDays} requestedDays={days} />
      </div>
      {!earthquakes.length && (
        <p role="status" className="px-4 pb-2 text-sm text-muted">
          {quakeEmptyMessage(window, shownDays)}
        </p>
      )}
      <SortableTable
        caption={
          <Caption title={title}>
            Sismos de los últimos {shownDays ?? days} días en España y su entorno, con fecha y hora en UTC. Fuente:{" "}
            {data.source.name}, {data.source.license} ({data.source.licenseNote}). {updatedLabel(data)}. Datos
            provisionales sujetos a revisión.
          </Caption>
        }
        columns={QUAKE_COLUMNS}
        rows={earthquakes}
        rowKey={(q) => q.id}
        initialSort={{ column: "time", direction: "descending" }}
      />
      <QuakeSourceNote data={data} className="border-t border-border px-4 py-2 text-xs leading-relaxed text-muted" />
    </>
  );
}

export function AirportTable({ title }: { title: string }) {
  const { data, isError, error, refetch } = useAirports();
  if (!data) return <Loading error={isError ? error.message : null} onRetry={() => refetch()} />;
  const columns: Column<Airport>[] = [
    { key: "name", label: "Aeropuerto", value: (a) => a.name },
    {
      key: "passengers",
      label: formatMonth(data.month),
      numeric: true,
      value: (a) => a.passengers,
      render: (a) => formatNumber(a.passengers),
    },
    {
      key: "previous",
      label: formatMonth(data.previousMonth),
      numeric: true,
      value: (a) => a.previous,
      render: (a) => (a.previous === null ? NO_DATA : formatNumber(a.previous)),
    },
    {
      key: "change",
      label: "Variación",
      numeric: true,
      value: (a) => a.change,
      render: (a) => {
        const c = CHANGE_CLASSES.find(({ key }) => key === changeClass(a.change));
        return c && a.change !== null ? (
          <span className="whitespace-nowrap" title={c.label}>
            <Dot color={c.color} />
            {formatPercent(a.change)}
          </span>
        ) : (
          NO_DATA
        );
      },
    },
  ];
  const { total } = data;
  return (
    <>
      <SortableTable
        caption={
          <Caption title={title}>
            Pasajeros que llegan y salen en cada aeropuerto, frente al mismo mes del año anterior. Fuente: Eurostat
            ({data.source.dataset}), {data.source.license}, {formatMonth(data.month)}.
          </Caption>
        }
        columns={columns}
        rows={data.airports}
        rowKey={(a) => a.code}
        initialSort={{ column: "passengers", direction: "descending" }}
        footer={
          <tr>
            <FooterCell first>Total</FooterCell>
            <FooterCell numeric>{formatNumber(total.passengers)}</FooterCell>
            <FooterCell numeric>{formatNumber(total.previous)}</FooterCell>
            <FooterCell numeric>{total.change === null ? NO_DATA : formatPercent(total.change)}</FooterCell>
          </tr>
        }
      />
      <SourceNote data={data} className="border-t border-border px-4 py-2 text-xs leading-relaxed text-muted" />
    </>
  );
}
