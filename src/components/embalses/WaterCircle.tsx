import type { Reservoir } from "@/lib/api/embalses";
import { fillPercent } from "@/lib/embalses";

const RADIUS = 112;
const RINGS = [0.25, 0.5, 0.75];

/** The reservoir as on the map, but big: the circle is its capacity, the fill is its water. */
export function WaterCircle({ reservoir }: { reservoir: Reservoir }) {
  const percent = fillPercent(reservoir);
  // Areas are to scale, so radii go with the square root.
  const radiusOf = (share: number) => RADIUS * Math.sqrt(Math.min(1, share));
  return (
    <svg
      viewBox="-116 -116 232 232"
      className="w-full max-w-64"
      role="img"
      aria-label={`${Math.round(percent)} % lleno`}
    >
      <circle r={RADIUS} className="fill-surface stroke-water-line" strokeWidth={1.5} />
      <circle r={radiusOf(percent / 100)} className="fill-water" />
      {RINGS.map((share) => (
        <circle
          key={share}
          r={radiusOf(share)}
          className="fill-none stroke-water-line"
          strokeOpacity={0.5}
          strokeWidth={0.8}
          strokeDasharray="2 3"
        />
      ))}
      <text
        y={14}
        textAnchor="middle"
        className="fill-white font-heading text-[42px] font-medium"
        // On a small puddle the figure spills over the paper, so it carries its own outline.
        style={{ paintOrder: "stroke", stroke: "#0b4a73", strokeWidth: percent < 30 ? 6 : 0 }}
      >
        {Math.round(percent)} %
      </text>
    </svg>
  );
}
