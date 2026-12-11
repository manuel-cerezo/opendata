import { useMemo, useState, type MouseEvent } from "react";
import { CanaryInset, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import type { RiverStation } from "@/lib/api/rios";
import { formatDate } from "@/lib/format";
import { useRiverFlow } from "@/lib/queries";
import { compareFlow, FLOW_CLASSES, flowClass, flowColor, formatFlow, NO_DATA_COLOR, riverDots } from "@/lib/riverFlow";
import { dotAt } from "@/lib/spainMap";

/** How far from a circle the pointer still counts, in CSS pixels. Fingers need more room. */
const TOLERANCE = { mouse: 4, touch: 14 };

/** Dashes for the stations that gave no data this week. */
const NO_DATA_DASH = "1.6 1.2";

/** Flow of the rivers in the last bulletin of the MITECO, compared with the usual. */
export function RiverLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useRiverFlow();
  const dots = useMemo(() => riverDots(data?.stations ?? []), [data]);
  const [hover, setHover] = useState<Hover<RiverStation> | null>(null);
  const station = data?.stations.find((s) => String(s.id) === selected);

  function stationAt(e: MouseEvent<SVGSVGElement>): RiverStation | null {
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
              fill={flowColor(s)}
              stroke="var(--fg)"
              strokeOpacity={isSelected ? 1 : 0.6}
              strokeWidth={isSelected ? 2.2 : 0.7}
              strokeDasharray={s.flow === null && !isSelected ? NO_DATA_DASH : undefined}
            />
          );
        })}
      </g>
    ),
    [dots, selected],
  );

  const count = (...keys: string[]) => data?.stations.filter((s) => keys.includes(flowClass(s) ?? "")).length ?? 0;
  const missing = data?.stations.filter((s) => s.flow === null).length ?? 0;

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        onClick={(e) => {
          const s = stationAt(e);
          onSelect(s ? String(s.id) : null);
        }}
        {...hoverHandlers(stationAt, setHover)}
        label="Mapa del caudal de los ríos en las estaciones de aforo del Ministerio. Pulsa en un punto para ver su dato. La misma información está, en forma de lista, a continuación."
      >
        {base}
        {circles}
      </SpainMap>

      <Legend>
        {data && station ? (
          <>
            <LegendTitle>{station.river}</LegendTitle>
            <p className="mb-1 text-muted">{station.place}</p>
            <p>
              {station.flow === null ? (
                compareFlow(station)
              ) : (
                <>
                  Lleva <strong className="font-semibold">{formatFlow(station.flow)}</strong>. {compareFlow(station)}
                </>
              )}
            </p>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data ? (
          <>
            <LegendTitle>El caudal de los ríos</LegendTitle>
            <p>
              Más agua de lo normal en {count("more", "much")} de las {data.stations.length} estaciones y menos en{" "}
              {count("less", "muchLess")}.{missing > 0 && ` Sin dato: ${missing}.`}
            </p>
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        <ul className="mt-3 space-y-0.5 border-t border-land-line pt-3 text-sm">
          {FLOW_CLASSES.map(({ key, label, color }) => (
            <li key={key} className="flex items-center gap-2">
              <Swatch color={color} />
              {label}
            </li>
          ))}
          <li className="flex items-center gap-2">
            <Swatch color={NO_DATA_COLOR} dashed />
            Sin dato
          </li>
        </ul>
        {data && (
          <p className="mt-3 text-xs text-muted">
            Cuanto más grande el punto, más agua lleva el río. Fuente: MITECO, boletín hidrológico del{" "}
            {formatDate(data.date)}. Datos provisionales. Lo normal es la mediana de esas fechas desde {data.since}: la
            mitad de los años llevó más agua y la otra mitad, menos.
          </p>
        )}
      </Legend>

      {hover && (
        <MapTooltip at={hover}>
          <TooltipTitle>{hover.item.river}</TooltipTitle>
          <p className="text-muted">{hover.item.place}</p>
          <p>
            <strong className="font-semibold">{hover.item.flow === null ? "Sin dato" : formatFlow(hover.item.flow)}</strong>
          </p>
          <p className="text-muted">{compareFlow(hover.item)}</p>
        </MapTooltip>
      )}

      {data && (
        <ul className="sr-only">
          {data.stations.map((s) => (
            <li key={s.id}>
              {s.river} en {s.place}: {s.flow === null ? "sin dato" : formatFlow(s.flow)}. {compareFlow(s)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Swatch({ color, dashed = false }: { color: string; dashed?: boolean }) {
  return (
    <svg viewBox="0 0 14 14" className="w-3.5 shrink-0" aria-hidden="true">
      <circle cx="7" cy="7" r="6" fill={color} stroke="var(--fg)" strokeOpacity={0.6} strokeDasharray={dashed ? "2.4 1.8" : undefined} />
    </svg>
  );
}
