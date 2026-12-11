import { Link } from "react-router-dom";
import { InCanaryInset } from "@/components/map/MapBase";
import { islandByCode, islandPath } from "@/lib/islands";
import { ISLAND_SHAPES, type IslandShape } from "@/lib/spainMap";

/** Ceuta and Melilla are a few kilometres wide: a ring makes them easy to find and to touch. */
const RING = 7;
const LABELS: Record<string, [dx: number, dy: number, anchor: "start" | "end"]> = {
  "150": [-RING - 2, 4, "end"],
  "160": [RING + 2, 4, "start"],
};

/**
 * The islands, Ceuta and Melilla, outlined with a dashed line because the weekly
 * bulletin doesn't cover them. Each one opens its page; `data-island` holds its code.
 */
export function IslandZones({ marked = [] }: { marked?: (string | null | undefined)[] }) {
  return (
    <g className="cursor-pointer" strokeLinejoin="round">
      {ISLAND_SHAPES.filter((s) => !s.inset).map((s) => (
        <Zone key={s.code} shape={s} marked={marked.includes(s.code)} />
      ))}
      <InCanaryInset>
        {ISLAND_SHAPES.filter((s) => s.inset).map((s) => (
          <Zone key={s.code} shape={s} marked={marked.includes(s.code)} />
        ))}
      </InCanaryInset>
    </g>
  );
}

function Zone({ shape: { code, d, centre }, marked }: { shape: IslandShape; marked: boolean }) {
  const zone = islandByCode(code);
  if (!zone) return null;
  const label = LABELS[code];
  const look = `${marked ? "fill-water/20" : "fill-transparent"} stroke-water-line`;
  return (
    <Link to={islandPath(zone)} aria-label={`Abrir ${zone.name}`}>
      <path data-island={code} d={d} className={look} strokeWidth={0.7} strokeDasharray="1.6 1.2" />
      {label && (
        <>
          <circle data-island={code} cx={centre[0]} cy={centre[1]} r={RING} className={look} strokeWidth={0.8} strokeDasharray="1.6 1.2" />
          <text
            x={centre[0] + label[0]}
            y={centre[1] + label[1]}
            textAnchor={label[2]}
            className="map-label pointer-events-none"
            style={{ fontSize: 10, strokeWidth: 2.5 }}
          >
            {zone.name}
          </text>
        </>
      )}
    </Link>
  );
}
