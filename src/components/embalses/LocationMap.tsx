import { MapBase } from "@/components/map/MapBase";
import type { Reservoir } from "@/lib/api/embalses";
import { MAP_HEIGHT, MAP_WIDTH, reservoirDots } from "@/lib/spainMap";

const WIDTH = 270;
const HEIGHT = 110;

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

/** The piece of the map around one reservoir, with its neighbours faded. */
export function LocationMap({ reservoir, reservoirs }: { reservoir: Reservoir; reservoirs: Reservoir[] }) {
  const dots = reservoirDots(reservoirs);
  const current = dots.find((dot) => dot.reservoir.id === reservoir.id);
  if (!current) return null;

  const left = clamp(current.x - WIDTH / 2, MAP_WIDTH - WIDTH);
  const top = clamp(current.y - HEIGHT / 2, MAP_HEIGHT - HEIGHT);
  return (
    <svg
      viewBox={`${left} ${top} ${WIDTH} ${HEIGHT}`}
      className="w-full border border-fg bg-sea"
      role="img"
      aria-label={`Situación de ${reservoir.name} en el mapa`}
    >
      {/* Too heavy for the prerendered HTML. */}
      {!import.meta.env.SSR && (
        <>
          <MapBase />
          {dots
            .filter((dot) => dot !== current)
            .map((dot) => (
              <circle key={dot.reservoir.id} cx={dot.x} cy={dot.y} r={dot.waterRadius} className="fill-water" opacity={0.35} />
            ))}
        </>
      )}
      <circle cx={current.x} cy={current.y} r={current.radius} className="fill-surface stroke-fg" strokeWidth={1} />
      <circle cx={current.x} cy={current.y} r={current.waterRadius} className="fill-water" />
      <text
        x={current.x}
        y={current.y - current.radius - 3}
        textAnchor="middle"
        className="map-label"
        style={{ fontSize: 9, strokeWidth: 2 }}
      >
        {reservoir.name}
      </text>
    </svg>
  );
}
