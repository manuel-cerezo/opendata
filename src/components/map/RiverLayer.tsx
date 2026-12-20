import { useMemo, useState, type MouseEvent } from "react";
import { CanaryInset, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import type { RiverStation } from "@/lib/api/rios";
import { formatDate } from "@/lib/format";
import { useRiverFlow } from "@/lib/queries";
import {
  compareFlow,
  DAM_COLOR,
  damNote,
  diamond,
  FLOW_CLASSES,
  flowClass,
  flowColor,
  formatFlow,
  NO_DATA_COLOR,
  riverDots,
} from "@/lib/riverFlow";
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
          const style = {
            fill: flowColor(s),
            stroke: "var(--sv-foreground)",
            strokeOpacity: isSelected ? 1 : 0.6,
            strokeWidth: isSelected ? 2.2 : 0.7,
            strokeDasharray: s.flow === null && !isSelected ? NO_DATA_DASH : undefined,
          };
          // Below a dam, a diamond: it measures the releases, not the river.
          return s.dam ? (
            <path key={s.id} d={diamond(x, y, radius)} strokeLinejoin="round" {...style} />
          ) : (
            <circle key={s.id} cx={x} cy={y} r={radius} {...style} />
          );
        })}
      </g>
    ),
    [dots, selected],
  );

  // The stations below a dam say nothing about the rain: they are told apart.
  const free = data?.stations.filter((s) => !s.dam) ?? [];
  const dams = (data?.stations.length ?? 0) - free.length;
  const count = (...keys: string[]) => free.filter((s) => keys.includes(flowClass(s) ?? "")).length;
  const missing = free.filter((s) => s.flow === null).length;

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        onClick={(e) => {
          const s = stationAt(e);
          onSelect(s ? String(s.id) : null);
        }}
        {...hoverHandlers(stationAt, setHover)}
        label="Mapa del caudal de los ríos en las estaciones de aforo del Ministerio. Los rombos están justo debajo de una presa y miden lo que suelta el embalse. Pulsa en un punto para ver su dato. La misma información está en una tabla, con el botón «Ver como tabla»."
      >
        {base}
        {circles}
      </SpainMap>

      <Legend>
        {data && station ? (
          <>
            <LegendTitle>{station.river}</LegendTitle>
            <p className="mb-1 text-muted">{station.place}</p>
            {station.dam && <p className="mb-1">{damNote(station.dam)}</p>}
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
              Más agua de lo normal en {count("more", "much")} de las {free.length} estaciones que miden el río y menos
              en {count("less", "muchLess")}.{missing > 0 && ` Sin dato: ${missing}.`}
              {dams > 0 && ` Otras ${dams} están justo debajo de una presa y miden lo que suelta.`}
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
          <li className="flex items-center gap-2">
            <Swatch color={DAM_COLOR} diamond />
            Bajo una presa: lo que suelta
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
          <p className="sv-datatip__note">{hover.item.place}</p>
          <p className="sv-datatip__value">
            <strong className="font-semibold">{hover.item.flow === null ? "Sin dato" : formatFlow(hover.item.flow)}</strong>
          </p>
          {hover.item.dam && <p className="sv-datatip__value">{damNote(hover.item.dam)}</p>}
          <p className="sv-datatip__note">{compareFlow(hover.item)}</p>
        </MapTooltip>
      )}

    </>
  );
}

function Swatch({ color, dashed = false, diamond: isDiamond = false }: { color: string; dashed?: boolean; diamond?: boolean }) {
  const style = { fill: color, stroke: "var(--sv-foreground)", strokeOpacity: 0.6, strokeDasharray: dashed ? "2.4 1.8" : undefined };
  return (
    <svg viewBox="0 0 14 14" className="w-3.5 shrink-0" aria-hidden="true">
      {isDiamond ? <path d={diamond(7, 7, 5.2)} strokeLinejoin="round" {...style} /> : <circle cx="7" cy="7" r="6" {...style} />}
    </svg>
  );
}
