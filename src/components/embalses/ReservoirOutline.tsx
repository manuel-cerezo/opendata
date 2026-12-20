import { useId } from "react";
import type { Reservoir } from "@/lib/api/embalses";
import type { ReservoirShape, ReservoirShapes } from "@/lib/api/siluetas";
import { fillPercent } from "@/lib/embalses";
import { useReservoirShapes } from "@/lib/queries";
import { formatKm, scaleBar, waterRadius } from "@/lib/silhouette";
import { WaterCircle } from "./WaterCircle";

/** Width of the drawing: the outline is 400 at most, plus a margin. */
const WIDTH = 440;
const PAD = 20;
/** Room under the outline for the scale and the north. */
const FOOT = 44;
const line = { strokeWidth: 1.2, strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" } as const;

/**
 * The real outline of the reservoir, seen from above, with the water it holds.
 * Falls back to the circle when the inventory has no outline for it.
 */
export function ReservoirOutline({ reservoir }: { reservoir: Reservoir }) {
  const { data, isError } = useReservoirShapes();
  const shape = data?.shapes[reservoir.slug];
  if (isError || (data && !shape?.r.length)) return <WaterCircle reservoir={reservoir} />;
  // Same room while it loads (and in the prerendered page), so nothing jumps.
  if (!data || !shape) return <div className="aspect-[440/360] w-full max-w-64" aria-hidden />;
  return <Outline reservoir={reservoir} shape={shape} source={data.source} />;
}

interface OutlineProps {
  reservoir: Reservoir;
  shape: ReservoirShape;
  source: ReservoirShapes["source"];
}

function Outline({ reservoir, shape, source }: OutlineProps) {
  const clip = useId();
  const percent = fillPercent(reservoir);
  const radius = waterRadius(shape.r, percent);
  const rounded = Math.round(percent);
  const left = (WIDTH - shape.w) / 2;
  const height = shape.h + 2 * PAD + FOOT;
  const bar = scaleBar(shape.km, Math.max(shape.w, shape.h));
  const foot = shape.h + 2 * PAD + 18;

  return (
    <figure className="w-full max-w-64">
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="w-full"
        role="img"
        aria-label={`Silueta del embalse de ${reservoir.name}: el azul cubre el ${rounded} % de su superficie`}
      >
        <g transform={`translate(${left} ${PAD})`}>
          <clipPath id={`${clip}-shape`}>
            <path d={shape.d} clipRule="evenodd" />
          </clipPath>
          <clipPath id={`${clip}-water`}>
            <circle cx={shape.dam[0]} cy={shape.dam[1]} r={radius} />
          </clipPath>
          <path d={shape.d} fillRule="evenodd" className="fill-surface stroke-muted" strokeOpacity={0.6} {...line} />
          <circle
            cx={shape.dam[0]}
            cy={shape.dam[1]}
            r={radius}
            clipPath={`url(#${clip}-shape)`}
            className="fill-water"
          />
          {/* The wet shore in blue, so that a thin, winding reservoir still shows its water. */}
          <path
            d={shape.d}
            fillRule="evenodd"
            clipPath={`url(#${clip}-water)`}
            className="fill-none stroke-water-line"
            {...line}
            strokeWidth={2}
          />
          <circle cx={shape.dam[0]} cy={shape.dam[1]} r={7} className="fill-foreground stroke-background" strokeWidth={2.5} />
        </g>

        <g className="fill-muted stroke-muted" style={{ fontSize: 22 }}>
          <path d={`M${PAD} ${foot - 7}v7h${bar.length}v-7`} fill="none" strokeWidth={2} />
          <text x={PAD + bar.length + 10} y={foot + 7} stroke="none">
            {formatKm(bar.km)}
          </text>
          <path d={`M${WIDTH - PAD - 8} ${foot + 8}l8-22 8 22-8-6z`} stroke="none" />
          <text x={WIDTH - PAD - 26} y={foot + 7} textAnchor="end" stroke="none">
            N
          </text>
        </g>
      </svg>
      <figcaption className="mt-2 text-sm text-muted">
        El embalse visto desde arriba. El azul cubre el {rounded}&nbsp;% de su superficie, como el agua que
        guarda, y empieza en la presa (●), porque al bajar el agua se retira hacia ella. No es la orilla de hoy,
        sino una aproximación. Contorno:{" "}
        <a href={source.url} className="underline underline-offset-2" target="_blank" rel="noreferrer">
          {source.name}
        </a>
        , {source.author}.
      </figcaption>
    </figure>
  );
}
