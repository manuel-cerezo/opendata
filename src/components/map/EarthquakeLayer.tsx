import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { CanaryInset, INSET, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import type { Earthquake, EarthquakeData, EarthquakeResult, EarthquakeWindow, EarthquakeWindowDays } from "@/lib/api/terremotos";
import {
  earthquakeDots,
  formatDepth,
  formatMagnitude,
  formatQuakeTime,
  isDataStale,
  isFutureUpdate,
  largestQuake,
  QUAKE_CLASSES,
  quakeColor,
  resolveWindow,
  UNKNOWN_COLOR,
  updatedLabel,
  windowOf,
} from "@/lib/earthquakes";
import { useEarthquakes } from "@/lib/queries";
import { dotAt } from "@/lib/spainMap";

/** How far from a circle the pointer still counts, in CSS pixels. Fingers need more room. */
const TOLERANCE = { mouse: 4, touch: 14 };

/** Where the Canary earthquakes go: the inset, as CanaryInset draws its islands. */
const CANARY_ORIGIN = { x: INSET.x + 3, y: INSET.y };

const WINDOWS: EarthquakeWindowDays[] = [3, 10, 30];
const NO_EVENTS: Earthquake[] = [];
const SAMPLE_RADII: Record<string, number> = { minor: 2.5, light: 4, moderate: 5.5, strong: 7 };

export interface EarthquakeLayerProps extends LayerProps {
  days?: EarthquakeWindowDays;
  onDaysChange?: (days: EarthquakeWindowDays) => void;
}

/** Earthquakes of the last 3, 10 or 30 days in Spain and its surroundings, from the IGN. */
export function EarthquakeLayer({ selected, onSelect, days = 3, onDaysChange }: EarthquakeLayerProps) {
  const { data, isError, error, refetch } = useEarthquakes();
  const shownDays = data ? resolveWindow(data.windows, days) : days;
  const window = data ? windowOf(data, shownDays) : null;
  const earthquakes = window?.earthquakes ?? NO_EVENTS;
  const dots = useMemo(() => earthquakeDots(earthquakes, CANARY_ORIGIN), [earthquakes]);
  const [hover, setHover] = useState<Hover<Earthquake> | null>(null);
  const quake = earthquakes.find((q) => q.id === selected);

  function quakeAt(e: MouseEvent<SVGSVGElement>): Earthquake | null {
    const matrix = e.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    const isMouse = "pointerType" in e.nativeEvent && e.nativeEvent.pointerType === "mouse";
    return dotAt(dots, x, y, (isMouse ? TOLERANCE.mouse : TOLERANCE.touch) * matrix.a)?.earthquake ?? null;
  }

  // Memoised because the mouse renders this component continuously.
  const base = useMemo(
    () => (
      <>
        <MapBase />
        <CanaryInset />
      </>
    ),
    [],
  );
  const circles = useMemo(
    () => (
      <g className="cursor-pointer">
        {dots.map(({ earthquake: q, x, y, radius }) => {
          const isSelected = q.id === selected;
          return (
            <circle
              key={q.id}
              cx={x}
              cy={y}
              r={radius}
              fill={quakeColor(q.magnitude)}
              stroke="var(--sv-foreground)"
              strokeOpacity={isSelected ? 1 : 0.6}
              strokeWidth={isSelected ? 2.2 : 0.7}
            />
          );
        })}
      </g>
    ),
    [dots, selected],
  );

  const hasUnknownMagnitude = earthquakes.some((q) => q.magnitude === null);

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        onClick={(e) => onSelect(quakeAt(e)?.id ?? null)}
        {...hoverHandlers(quakeAt, setHover)}
        label="Mapa de los terremotos de los últimos días en España y su entorno, con datos del IGN. El tamaño y el color de los círculos dependen de la magnitud. Pulsa en un círculo para ver su dato. La misma información está en una tabla, con el botón «Ver como tabla»."
      >
        {base}
        {circles}
      </SpainMap>

      <Legend>
        {data && quake ? (
          <>
            <LegendTitle>{quake.place}</LegendTitle>
            <p>
              <strong className="font-semibold">Magnitud {formatMagnitude(quake.magnitude)}</strong>
              {quake.magnitudeType && <span className="text-muted"> ({quake.magnitudeType})</span>}
            </p>
            <p>{formatQuakeTime(quake.time)}</p>
            <p>Profundidad: {formatDepth(quake.depthKm)}</p>
            {quake.intensity && <p>Intensidad: {quake.intensity}</p>}
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data && shownDays !== null ? (
          <>
            <LegendTitle>Terremotos</LegendTitle>
            <Summary data={data} window={window} days={shownDays} />
            <QuakeWindowPicker
              windows={data.windows}
              days={shownDays}
              onChange={onDaysChange}
              className="mt-3"
            />
            <QuakeNotices data={data} days={shownDays} requestedDays={days} />
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        <ul className="mt-3 space-y-0.5 border-t border-land-line pt-3 text-sm">
          {QUAKE_CLASSES.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-2">
              <svg viewBox="0 0 18 18" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="9" cy="9" r={SAMPLE_RADII[key]} fill={color} stroke="var(--sv-foreground)" strokeOpacity={0.6} />
              </svg>
              Magnitud {label}
            </li>
          ))}
          {hasUnknownMagnitude && (
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 18 18" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="9" cy="9" r="2.5" fill={UNKNOWN_COLOR} stroke="var(--sv-foreground)" strokeOpacity={0.6} />
              </svg>
              Sin magnitud
            </li>
          )}
        </ul>
        <p className="mt-2 text-sm">Tamaño y color según la magnitud. Horas en UTC.</p>
        {data && <QuakeSourceNote data={data} compact className="mt-3 text-[11px] leading-snug text-muted" />}
      </Legend>

      {hover && data && (
        <MapTooltip at={hover}>
          <TooltipTitle>{hover.item.place}</TooltipTitle>
          <p className="sv-datatip__value">
            <strong className="font-semibold">Magnitud {formatMagnitude(hover.item.magnitude)}</strong>
            {hover.item.magnitudeType && ` · ${hover.item.magnitudeType}`}
          </p>
          <p className="sv-datatip__note">{formatQuakeTime(hover.item.time)}</p>
          <p className="sv-datatip__note">Profundidad: {formatDepth(hover.item.depthKm)}</p>
        </MapTooltip>
      )}
    </>
  );
}

function Summary({ window, days }: { data: EarthquakeData; window: EarthquakeWindow | null; days: EarthquakeWindowDays }) {
  if (!window) {
    return <p>La fuente del IGN no incluye la ventana de {days} días.</p>;
  }
  const total = window.earthquakes.length;
  if (window.counts.source === 0) {
    return (
      <p>
        El IGN no devuelve ahora mismo datos de terremotos para este periodo. Eso no significa que no haya habido
        terremotos: puede tratarse de un fallo de la fuente.
      </p>
    );
  }
  if (!total) {
    return (
      <p>
        En los datos del IGN de este periodo no figura ningún sismo con fecha y coordenadas válidas dentro de España y su
        entorno. Eso no permite asegurar que no haya habido terremotos.
      </p>
    );
  }
  const largest = largestQuake(window.earthquakes);
  const omitted = window.counts.outside;
  return (
    <>
      <p>
        <strong className="font-semibold">{total}</strong> {total === 1 ? "sismo" : "sismos"} en {days} días en España y
        su entorno.
        {largest && (
          <>
            {" "}
            El mayor: <strong className="font-semibold">{formatMagnitude(largest.magnitude)}</strong> en {largest.place}.
          </>
        )}
      </p>
      {omitted > 0 && (
        <p className="mt-1 text-sm text-muted">
          No se {omitted === 1 ? "muestra 1 sismo" : `muestran ${omitted} sismos`} del boletín por estar fuera de España y
          su entorno.
        </p>
      )}
    </>
  );
}

export function QuakeWindowPicker({
  windows,
  days,
  onChange,
  className = "",
}: {
  windows?: EarthquakeData["windows"];
  days: EarthquakeWindowDays;
  onChange?: (days: EarthquakeWindowDays) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label="Periodo de los terremotos" className={`sv-segmented sv-segmented--fill pointer-coarse:[--sv-touch-target:2.75rem] ${className}`}>
      {WINDOWS.map((option) => {
        const available = windows ? Boolean(windows[option]) : true;
        return (
          <button
            key={option}
            type="button"
            disabled={!available}
            title={available ? undefined : `La fuente del IGN no incluye la ventana de ${option} días`}
            aria-pressed={available && option === days}
            onClick={() => onChange?.(option)}
            className="sv-segmented__option"
          >
            {option} días
          </button>
        );
      })}
    </div>
  );
}

/** Savia's warning (sv-alert), without an icon: the legend is narrow and the title says what happens. */
function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="status" className="sv-alert sv-alert--warning mt-3 gap-x-0">
      <div className="sv-alert__content">
        <p className="sv-alert__title">{title}</p>
        <p className="sv-alert__text">{children}</p>
      </div>
    </div>
  );
}

/** Warnings about the source: fallback snapshot, stale data, future clock or unknown update time. */
export function QuakeNotices({
  data,
  days,
  requestedDays,
}: {
  data: EarthquakeResult;
  days: EarthquakeWindowDays | null;
  requestedDays?: EarthquakeWindowDays;
}) {
  const stale = isDataStale(data.updated);
  const future = isFutureUpdate(data.updated);
  const requestedMissing = requestedDays !== undefined && days !== null && requestedDays !== days;
  return (
    <>
      {data.fallback && (
        <Notice title="No se ha podido consultar al IGN">
          {data.fallback.message.replace(/\.$/, "")}. Se muestran los últimos datos guardados: {updatedLabel(data)}.
        </Notice>
      )}
      {!data.fallback && stale && (
        <Notice title="Pueden faltar sismos recientes">
          El IGN no actualiza estos datos desde hace más de 20 minutos.
        </Notice>
      )}
      {future && (
        <Notice title="Revisa la fecha y la hora de tu equipo">
          La hora de actualización del IGN es posterior a la de este dispositivo.
        </Notice>
      )}
      {data.updatedFrom === "descarga" && !data.fallback && (
        <p className="mt-2 text-xs text-muted">
          El IGN no envía su hora de actualización: se muestra la hora a la que se descargaron los datos.
        </p>
      )}
      {requestedMissing && (
        <p className="mt-2 text-xs text-muted">
          El IGN no envía ahora mismo la ventana de {requestedDays} días; se muestran los datos de {days} días.
        </p>
      )}
    </>
  );
}

/** Source, licence and real update time; shared by the legend and the table. */
export function QuakeSourceNote({
  data,
  className = "mt-3 text-xs text-muted",
  compact = false,
}: {
  data: EarthquakeData;
  className?: string;
  compact?: boolean;
}) {
  return (
    <p className={className}>
      Fuente:{" "}
      <a
        href={data.source.url}
        title={compact ? data.source.name : undefined}
        className="sv-link"
        target="_blank"
        rel="noreferrer"
      >
        {compact ? "IGN" : data.source.name}
      </a>
      , {data.source.license} (
      <a href={data.source.licenseUrl} className="sv-link" target="_blank" rel="noreferrer">
        {data.source.licenseNote}
      </a>
      ). {updatedLabel(data)}. {compact ? "Datos provisionales." : "Datos provisionales sujetos a revisión."}
    </p>
  );
}
