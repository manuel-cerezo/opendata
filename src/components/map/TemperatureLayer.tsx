import { useMemo, useState, type MouseEvent } from "react";
import { CanaryInset, INSET, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import type { TemperaturePlace, WeeklyTemperature } from "@/lib/api/temperatura";
import { formatDate } from "@/lib/format";
import { useWeeklyTemperature } from "@/lib/queries";
import { dotAt } from "@/lib/spainMap";
import {
  compareTemperature,
  countClasses,
  formatTemp,
  TEMPERATURE_CLASSES,
  temperatureColor,
  temperatureDots,
  temperatureWeek,
} from "@/lib/temperature";

/** How far from a circle the pointer still counts, in CSS pixels. Fingers need more room. */
const TOLERANCE = { mouse: 4, touch: 14 };

/** Where the Canary places go: the inset, as CanaryInset draws its islands. */
const CANARY_ORIGIN = { x: INSET.x + 3, y: INSET.y };

/** Mean temperature of the last week in each capital, against the usual of those dates (OD-50). */
export function TemperatureLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useWeeklyTemperature();
  const dots = useMemo(() => temperatureDots(data?.places ?? [], CANARY_ORIGIN), [data]);
  const [hover, setHover] = useState<Hover<TemperaturePlace> | null>(null);
  const place = data?.places.find((p) => p.id === selected);

  function placeAt(e: MouseEvent<SVGSVGElement>): TemperaturePlace | null {
    const matrix = e.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    const isMouse = "pointerType" in e.nativeEvent && e.nativeEvent.pointerType === "mouse";
    return dotAt(dots, x, y, (isMouse ? TOLERANCE.mouse : TOLERANCE.touch) * matrix.a)?.place ?? null;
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
        {dots.map(({ place: p, x, y, radius }) => {
          const isSelected = p.id === selected;
          return (
            <circle
              key={p.id}
              cx={x}
              cy={y}
              r={radius}
              fill={temperatureColor(p)}
              stroke="var(--sv-foreground)"
              strokeOpacity={isSelected ? 1 : 0.6}
              strokeWidth={isSelected ? 2.2 : 0.7}
              // Without data: only a dashed outline, apart from the usual.
              strokeDasharray={p.temp === null ? "2 1.5" : undefined}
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
        onClick={(e) => {
          const p = placeAt(e);
          onSelect(p ? p.id : null);
        }}
        {...hoverHandlers(placeAt, setHover)}
        label="Mapa de la temperatura media de la última semana en cada capital de provincia y en las islas, frente a lo normal. Pulsa en un punto para ver su dato. La misma información está en una tabla, con el botón «Ver como tabla»."
      >
        {base}
        {circles}
      </SpainMap>

      <Legend>
        {data && place ? (
          <>
            <LegendTitle>{place.name}</LegendTitle>
            <PlaceFigure place={place} />
            <p className="mt-1 text-sm text-muted">Estación de AEMET: {place.station}.</p>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data ? (
          <>
            <LegendTitle>La temperatura de la semana</LegendTitle>
            <p>{summary(data)}</p>
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        <ul className="mt-3 space-y-1 border-t border-land-line pt-3 text-sm">
          {TEMPERATURE_CLASSES.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-2">
              <svg viewBox="0 0 14 14" className="w-3.5 shrink-0" aria-hidden="true">
                <circle cx="7" cy="7" r="6" fill={color} stroke="var(--sv-foreground)" strokeOpacity={0.6} />
              </svg>
              {label}
            </li>
          ))}
          {data?.places.some((p) => p.temp === null) && (
            <li className="flex items-center gap-2">
              <svg viewBox="0 0 14 14" className="w-3.5 shrink-0" aria-hidden="true">
                <circle cx="7" cy="7" r="6" fill="var(--neighbour)" stroke="var(--sv-foreground)" strokeOpacity={0.6} strokeDasharray="2.5 2" />
              </svg>
              Sin dato esta semana
            </li>
          )}
        </ul>
        <p className="mt-2 text-sm">Lo normal: menos de un grado arriba o abajo.</p>
        {data && <p className="mt-3 text-xs text-muted">{temperatureSource(data)}</p>}
      </Legend>

      {hover && (
        <MapTooltip at={hover}>
          <TooltipTitle>{hover.item.name}</TooltipTitle>
          <div className="sv-datatip__value">
            <PlaceFigure place={hover.item} />
          </div>
        </MapTooltip>
      )}
    </>
  );
}

function PlaceFigure({ place }: { place: TemperaturePlace }) {
  if (place.temp === null) return <p className="text-muted">Sin dato suficiente esta semana.</p>;
  return (
    <>
      <p>
        <strong className="font-semibold">{formatTemp(place.temp)}</strong> de media en la última semana
      </p>
      <p className="text-muted">{compareTemperature(place)}</p>
    </>
  );
}

/** "Del 8 al 14 de diciembre hizo más calor de lo normal en 20 de los 53 lugares, y más frío en 18." */
function summary(data: WeeklyTemperature): string {
  const { total, warmer, colder } = countClasses(data);
  const week = temperatureWeek(data);
  return `${week.charAt(0).toUpperCase()}${week.slice(1)} hizo más calor de lo normal en ${warmer} de los ${total} lugares con dato, y más frío en ${colder}.`;
}

/** Source and how the figures are worked out: under the map and under the table. */
export function temperatureSource(data: WeeklyTemperature): string {
  return (
    `Fuente: AEMET, datos diarios hasta el ${formatDate(data.to)} y valores normales 1991-2020 de la estación de ` +
    "cada capital y de cada isla. La media de la semana y lo normal de esos días son cálculos nuestros."
  );
}
