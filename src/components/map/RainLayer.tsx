import { useMemo, useState, type MouseEvent } from "react";
import { CanaryInset, INSET, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import type { RainStation } from "@/lib/api/pluviometros";
import { formatDate } from "@/lib/format";
import { useWeeklyRain } from "@/lib/queries";
import { dotAt } from "@/lib/spainMap";
import { compareRain, formatMm, RAIN_CLASSES, rainClass, rainColor, stationDots } from "@/lib/weeklyRain";

/** How far from a circle the pointer still counts, in CSS pixels. Fingers need more room. */
const TOLERANCE = { mouse: 4, touch: 14 };

/** Where the Canary stations go: the inset, as CanaryInset draws its islands. */
const CANARY_ORIGIN = { x: INSET.x + 3, y: INSET.y };

/** Rain of the last week at the gauges of the MITECO, compared with the usual. */
export function RainLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useWeeklyRain();
  const dots = useMemo(() => stationDots(data?.stations ?? [], CANARY_ORIGIN), [data]);
  const [hover, setHover] = useState<Hover<RainStation> | null>(null);
  const station = data?.stations.find((s) => String(s.id) === selected);

  function stationAt(e: MouseEvent<SVGSVGElement>): RainStation | null {
    const matrix = e.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    const isMouse = "pointerType" in e.nativeEvent && e.nativeEvent.pointerType === "mouse";
    return dotAt(dots, x, y, (isMouse ? TOLERANCE.mouse : TOLERANCE.touch) * matrix.a)?.station ?? null;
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
        {dots.map(({ station: s, x, y, radius }) => {
          const isSelected = String(s.id) === selected;
          return (
            <circle
              key={s.id}
              cx={x}
              cy={y}
              r={radius}
              fill={rainColor(s)}
              stroke="var(--fg)"
              strokeOpacity={isSelected ? 1 : 0.6}
              strokeWidth={isSelected ? 2.2 : 0.7}
            />
          );
        })}
      </g>
    ),
    [dots, selected],
  );

  const count = (...keys: string[]) => data?.stations.filter((s) => keys.includes(rainClass(s) ?? "")).length ?? 0;

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        onClick={(e) => {
          const s = stationAt(e);
          onSelect(s ? String(s.id) : null);
        }}
        {...hoverHandlers(stationAt, setHover)}
        label="Mapa de la lluvia de la última semana en las estaciones del Ministerio. Pulsa en un punto para ver su dato. La misma información está, en forma de lista, a continuación."
      >
        {base}
        {circles}
      </SpainMap>

      <Legend>
        {data && station ? (
          <>
            <LegendTitle>{station.name}</LegendTitle>
            <p>
              <strong className="font-semibold">{formatMm(station.rain)}</strong> en la última semana. {compareRain(station)}
            </p>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data ? (
          <>
            <LegendTitle>La lluvia de la semana</LegendTitle>
            <p>
              Ha llovido más de lo normal en {count("more", "much")} de las {data.stations.length} estaciones, y menos
              en {count("less")}.
            </p>
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        <ul className="mt-3 space-y-1 border-t border-land-line pt-3 text-sm">
          {RAIN_CLASSES.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-2">
              <svg viewBox="0 0 14 14" className="w-3.5 shrink-0" aria-hidden="true">
                <circle cx="7" cy="7" r="6" fill={color} stroke="var(--fg)" strokeOpacity={0.6} />
              </svg>
              {label}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm">Cuanto más grande el punto, más ha llovido.</p>
        {data && (
          <p className="mt-3 text-xs text-muted">
            Fuente: MITECO, boletín hidrológico del {formatDate(data.date)}. Datos provisionales. Lo normal es la media de
            esas fechas desde {data.since}.
          </p>
        )}
      </Legend>

      {hover && (
        <MapTooltip at={hover}>
          <TooltipTitle>{hover.item.name}</TooltipTitle>
          <p>
            <strong className="font-semibold">{formatMm(hover.item.rain)}</strong> en la última semana
          </p>
          <p className="text-muted">{compareRain(hover.item)}</p>
        </MapTooltip>
      )}

      {data && (
        <ul className="sr-only">
          {data.stations.map((s) => (
            <li key={s.id}>
              {s.name}: {formatMm(s.rain)}. {compareRain(s)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
