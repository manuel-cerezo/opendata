import type { ReactNode } from "react";
import { MAP_HEIGHT, MAP_WIDTH, NEIGHBOURS, PROVINCE_SHAPES, type ProvinceShape } from "@/lib/spainMap";

interface ProvincesProps {
  /** How to draw each province. */
  province?: (shape: ProvinceShape) => ReactNode;
  /** Codes of the provinces to outline. */
  outlined?: (string | null | undefined)[];
}

const plainProvince = (shape: ProvinceShape) => (
  <path key={shape.code} d={shape.d} className="fill-land stroke-land-line" />
);

/** Neighbouring countries and provinces, to be drawn inside an <svg>. */
export function MapBase(props: ProvincesProps) {
  return (
    <>
      <path d={NEIGHBOURS} className="fill-neighbour stroke-land-line" strokeWidth={0.5} strokeOpacity={0.6} />
      <Provinces shapes={PROVINCE_SHAPES.filter((s) => !s.inset)} {...props} />
    </>
  );
}

export const INSET = { x: MAP_WIDTH - 126, y: MAP_HEIGHT - 68, width: 112, height: 56 };

/** The Canary Islands, brought next to the Peninsula. */
export function CanaryInset(props: ProvincesProps) {
  return (
    <>
      <rect x={INSET.x} y={INSET.y} width={INSET.width} height={INSET.height} className="fill-sea stroke-fg" strokeWidth={0.8} />
      <InCanaryInset>
        <Provinces shapes={PROVINCE_SHAPES.filter((s) => s.inset)} {...props} />
      </InCanaryInset>
    </>
  );
}

/** Places whatever is drawn in the coordinates of the inset (shapes with `inset`) over it. */
export function InCanaryInset({ children }: { children: ReactNode }) {
  return <g transform={`translate(${INSET.x + 3} ${INSET.y})`}>{children}</g>;
}

function Provinces({ shapes, province = plainProvince, outlined = [] }: ProvincesProps & { shapes: ProvinceShape[] }) {
  return (
    <g strokeWidth={0.7} strokeLinejoin="round">
      {shapes.map(province)}
      {/* On top, so that no neighbour covers them. */}
      {shapes
        .filter((s) => outlined.includes(s.code))
        .map((s) => (
          <path key={s.code} d={s.d} className="pointer-events-none fill-none stroke-fg" strokeWidth={1.8} />
        ))}
    </g>
  );
}
