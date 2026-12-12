import { MapBase } from "@/components/map/MapBase";
import type { Reservoir } from "@/lib/api/embalses";
import { MAP_HEIGHT, MAP_WIDTH, reservoirDots, type ReservoirDot } from "@/lib/spainMap";

const WIDTH = 270;
const HEIGHT = 110;
/** The invisible circle that answers taps: a bit beyond the water, never under this radius. */
const HIT_PAD = 5;
const HIT_MIN = 9;

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

const hitRadius = (dot: ReservoirDot) => Math.max(dot.radius + HIT_PAD, HIT_MIN);

/** The piece of the map around one reservoir, with its neighbours as links. */
export function LocationMap({ reservoir, reservoirs }: { reservoir: Reservoir; reservoirs: Reservoir[] }) {
  const dots = reservoirDots(reservoirs);
  const current = dots.find((dot) => dot.reservoir.id === reservoir.id);
  if (!current) return null;

  const left = clamp(current.x - WIDTH / 2, MAP_WIDTH - WIDTH);
  const top = clamp(current.y - HEIGHT / 2, MAP_HEIGHT - HEIGHT);
  // Only neighbours inside the frame are linked: the rest are invisible and would
  // just add tab stops. They overlap as on the map, smallest on top.
  const neighbours = dots
    .filter((dot) => dot !== current)
    .filter((dot) => {
      const hit = hitRadius(dot);
      return dot.x + hit > left && dot.x - hit < left + WIDTH && dot.y + hit > top && dot.y - hit < top + HEIGHT;
    });

  return (
    <svg
      viewBox={`${left} ${top} ${WIDTH} ${HEIGHT}`}
      className="w-full border border-fg bg-sea"
      role="group"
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
          {neighbours.map((dot) => (
            <a
              key={dot.reservoir.id}
              href={`/embalses/${dot.reservoir.slug}`}
              className="location-link"
              aria-label={`Ir al embalse de ${dot.reservoir.name}`}
            >
              <circle cx={dot.x} cy={dot.y} r={hitRadius(dot)} className="location-hit" fill="transparent" />
              <text
                x={dot.x}
                y={dot.y - dot.radius - 3}
                textAnchor="middle"
                className="map-label location-name"
                style={{ fontSize: 9, strokeWidth: 2 }}
              >
                {dot.reservoir.name}
              </text>
            </a>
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
