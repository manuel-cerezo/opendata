import { useMemo, useState, type MouseEvent } from "react";
import { CanaryInset, INSET, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import type { Airport, AirportPassengers } from "@/lib/api/aeropuertos";
import { airportDots, CHANGE_CLASSES, changeColor, compareText, formatChange, formatMonth, formatPassengers, NO_CHANGE_COLOR } from "@/lib/airports";
import { formatDate } from "@/lib/format";
import { useAirports } from "@/lib/queries";
import { dotAt } from "@/lib/spainMap";

/** How far from a circle the pointer still counts, in CSS pixels. Fingers need more room. */
const TOLERANCE = { mouse: 4, touch: 14 };

/** Where the Canary airports go: the inset, as CanaryInset draws its islands. */
const CANARY_ORIGIN = { x: INSET.x + 3, y: INSET.y };

/** Airports in the network of Aena, of which Eurostat has only the main ones. */
const AENA_AIRPORTS = 46;

/** Passengers of each airport in the last complete month at Eurostat, against a year earlier. */
export function AirportLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useAirports();
  const dots = useMemo(() => airportDots(data?.airports ?? [], CANARY_ORIGIN), [data]);
  const [hover, setHover] = useState<Hover<Airport> | null>(null);
  const airport = data?.airports.find((a) => a.code === selected);

  function airportAt(e: MouseEvent<SVGSVGElement>): Airport | null {
    const matrix = e.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    const isMouse = "pointerType" in e.nativeEvent && e.nativeEvent.pointerType === "mouse";
    return dotAt(dots, x, y, (isMouse ? TOLERANCE.mouse : TOLERANCE.touch) * matrix.a)?.airport ?? null;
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
        {dots.map(({ airport: a, x, y, radius }) => {
          const isSelected = a.code === selected;
          return (
            <circle
              key={a.code}
              cx={x}
              cy={y}
              r={radius}
              fill={changeColor(a.change)}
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

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        onClick={(e) => onSelect(airportAt(e)?.code ?? null)}
        {...hoverHandlers(airportAt, setHover)}
        label="Mapa de los pasajeros de cada aeropuerto en un mes, con datos de Eurostat. Pulsa en un círculo para ver su dato. La misma información está en una tabla, con el botón «Ver como tabla»."
      >
        {base}
        {circles}
      </SpainMap>

      <Legend>
        {data && airport ? (
          <>
            <LegendTitle>{airport.name}</LegendTitle>
            <p>
              <strong className="font-semibold">{formatPassengers(airport.passengers)}{airport.passengers >= 999_500 ? " de" : ""} pasajeros</strong> en{" "}
              {formatMonth(data.month)}. {compareText(airport, data.previousMonth)}
            </p>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data ? (
          <>
            <LegendTitle>Pasajeros de avión</LegendTitle>
            <Summary data={data} />
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        {data && (
          <p className="mt-3 border-t border-land-line pt-3 text-sm">Frente a {formatMonth(data.previousMonth)}:</p>
        )}
        <ul className="mt-1 space-y-0.5 text-sm">
          {CHANGE_CLASSES.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-2">
              <Swatch color={color} />
              {label}
            </li>
          ))}
          {data?.airports.some((a) => a.change === null) && (
            <li className="flex items-center gap-2">
              <Swatch color={NO_CHANGE_COLOR} />
              Sin dato para comparar
            </li>
          )}
        </ul>
        <p className="mt-2 text-sm">El área de cada círculo es proporcional a sus pasajeros.</p>
        {data && <SourceNote data={data} />}
      </Legend>

      {hover && data && (
        <MapTooltip at={hover}>
          <TooltipTitle>{hover.item.name}</TooltipTitle>
          <p className="sv-datatip__value">
            <strong className="font-semibold">{formatPassengers(hover.item.passengers)}</strong>{hover.item.passengers >= 999_500 ? " de" : ""} pasajeros en{" "}
            {formatMonth(data.month)}
          </p>
          <p className="sv-datatip__note">{compareText(hover.item, data.previousMonth)}</p>
        </MapTooltip>
      )}
    </>
  );
}

function Summary({ data }: { data: AirportPassengers }) {
  const { total, airports, month, previousMonth } = data;
  return (
    <p>
      En {formatMonth(month)} pasaron {formatPassengers(total.passengers)} de pasajeros por los {airports.length}{" "}
      aeropuertos con datos
      {total.change === null ? "." : `, ${formatChange(total.change).replace(/^[+−]/, "un ")} ${total.change >= 0 ? "más" : "menos"} que en ${formatMonth(previousMonth)}.`}
    </p>
  );
}

/** The source, its licence, the month and why it is not the last one. */
export function SourceNote({ data, className = "mt-3 text-xs text-muted" }: { data: AirportPassengers; className?: string }) {
  return (
    <p className={className}>
      Fuente:{" "}
      <a href={data.source.url} className="underline underline-offset-2 hover:text-accent">
        Eurostat ({data.source.dataset})
      </a>
      , {data.source.license}, con datos de {formatMonth(data.month)} actualizados el {formatDate(data.updated)}. Eurostat los
      publica con unos meses de retraso y solo incluye los aeropuertos principales: {data.airports.length} de los{" "}
      {AENA_AIRPORTS} de la red de Aena.
    </p>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 14 14" className="w-3.5 shrink-0" aria-hidden="true">
      <circle cx="7" cy="7" r="6" fill={color} stroke="var(--sv-foreground)" strokeOpacity={0.6} />
    </svg>
  );
}
