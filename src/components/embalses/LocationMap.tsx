import { MapBase } from "@/components/map/MapBase";
import type { Reservoir } from "@/lib/api/embalses";
import { grow, MAP_HEIGHT, MAP_WIDTH, reservoirDots, roundTo, type ReservoirDot } from "@/lib/spainMap";

const WIDTH = 270;
const HEIGHT = 110;
/** The invisible circle that answers taps: a bit beyond the water, never under this radius. */
const HIT_PAD = 5;
const HIT_MIN = 9;

const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

const hitRadius = (dot: ReservoirDot) => Math.max(roundTo(dot.radius + HIT_PAD), HIT_MIN);
/** Where the name goes, over the circle. */
const nameY = (dot: ReservoirDot) => roundTo(dot.y - dot.radius - 3);

/** The piece of the map around one reservoir, with its neighbours as links. */
export function LocationMap({ reservoir, reservoirs }: { reservoir: Reservoir; reservoirs: Reservoir[] }) {
  const dots = reservoirDots(reservoirs);
  const current = dots.find((dot) => dot.reservoir.id === reservoir.id);
  if (!current) return null;

  const left = clamp(current.x - WIDTH / 2, MAP_WIDTH - WIDTH);
  const top = clamp(current.y - HEIGHT / 2, MAP_HEIGHT - HEIGHT);
  const frame = { x: left, y: top, width: WIDTH, height: HEIGHT };
  const inFrame = (dot: ReservoirDot, reach: number) =>
    dot.x + reach > left && dot.x - reach < left + WIDTH && dot.y + reach > top && dot.y - reach < top + HEIGHT;
  // Only what can be seen goes in, so that the prerendered page stays light.
  const others = dots.filter((dot) => dot !== current && inFrame(dot, dot.waterRadius));
  // Only neighbours inside the frame are linked: the rest are invisible and would
  // just add tab stops. They overlap as on the map, smallest on top.
  const neighbours = dots.filter((dot) => dot !== current && inFrame(dot, hitRadius(dot)));

  return (
    <svg
      viewBox={`${left} ${top} ${WIDTH} ${HEIGHT}`}
      className="w-full border border-foreground bg-sea"
      role="group"
      aria-label={`Situación de ${reservoir.name} en el mapa`}
    >
      {/* Only the land of the frame (and a bit more, to hide the cut): the whole
          map would be too heavy for each prerendered page. */}
      <MapBase box={grow(frame, 4)} />
      {others.map((dot) => (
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
          <text x={dot.x} y={nameY(dot)} textAnchor="middle" className="map-label location-label location-name">
            {dot.reservoir.name}
          </text>
        </a>
      ))}
      <circle cx={current.x} cy={current.y} r={current.radius} className="fill-surface stroke-foreground" strokeWidth={1} />
      <circle cx={current.x} cy={current.y} r={current.waterRadius} className="fill-water" />
      <text x={current.x} y={nameY(current)} textAnchor="middle" className="map-label location-label">
        {reservoir.name}
      </text>
    </svg>
  );
}
