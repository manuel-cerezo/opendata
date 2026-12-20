import { createContext, isValidElement, use, type ReactNode, type SVGProps } from "react";
import { clipPath, MAP_HEIGHT, MAP_WIDTH, NEIGHBOURS, PROVINCE_SHAPES, type Box, type ProvinceShape } from "@/lib/spainMap";

interface ProvincesProps {
  /** How to draw each province. */
  province?: (shape: ProvinceShape) => ReactNode;
  /** Codes of the provinces to outline. */
  outlined?: (string | null | undefined)[];
  /** Only the land that reaches into this part of the map: lighter, for the small maps. */
  box?: Box;
}

const plainProvince = (shape: ProvinceShape) => (
  <path key={shape.code} d={shape.d} className="fill-land stroke-land-line" />
);

/** True where the land is drawn once, in LandDefs, and each map reuses it. */
const SharedLand = createContext(false);

const landId = (code: string) => `tierra-${code}`;

/**
 * What any screen shows of the neighbours without zooming, from a wide monitor to a
 * tablet upright: the rest, far beyond, waits for the app.
 */
const PRERENDERED_LAND = { x: -320, y: -230, width: 1352, height: 892 };

/**
 * For the prerendered home page, which carries every layer of the map: the land
 * goes once, unstyled, and each layer draws it with <use> and its own colours.
 */
export function LandDefs({ children }: { children: ReactNode }) {
  return (
    <SharedLand value>
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <defs>
          <path id={landId("vecinos")} d={clipPath(NEIGHBOURS, PRERENDERED_LAND)} />
          {PROVINCE_SHAPES.map((s) => (
            <path key={s.code} id={landId(s.code)} d={s.d} />
          ))}
        </defs>
      </svg>
      {children}
    </SharedLand>
  );
}

/** The path, or a <use> of the same land with its attributes when the land is shared. */
function useLand(box?: Box) {
  const shared = use(SharedLand) && !box;
  return (code: string, element: ReactNode) => {
    if (!shared || !isValidElement<SVGProps<SVGPathElement>>(element)) return element;
    const { d: _, ...attributes } = element.props;
    return <use key={code} href={`#${landId(code)}`} {...(attributes as SVGProps<SVGUseElement>)} />;
  };
}

/** Neighbouring countries and provinces, to be drawn inside an <svg>. */
export function MapBase(props: ProvincesProps) {
  const { box } = props;
  const land = useLand(box);
  return (
    <>
      {land(
        "vecinos",
        <path d={box ? clipPath(NEIGHBOURS, box) : NEIGHBOURS} className="fill-neighbour stroke-land-line" strokeWidth={0.5} strokeOpacity={0.6} />,
      )}
      <Provinces shapes={PROVINCE_SHAPES.filter((s) => !s.inset)} {...props} />
    </>
  );
}

export const INSET = { x: MAP_WIDTH - 126, y: MAP_HEIGHT - 68, width: 112, height: 56 };

/** The Canary Islands, brought next to the Peninsula. */
export function CanaryInset(props: ProvincesProps) {
  return (
    <>
      <rect x={INSET.x} y={INSET.y} width={INSET.width} height={INSET.height} className="fill-sea stroke-foreground" strokeWidth={0.8} />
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

/** The provinces, or the pieces of them inside the box. */
export function clipShapes(shapes: ProvinceShape[], box?: Box): ProvinceShape[] {
  if (!box) return shapes;
  return shapes.map((s) => ({ ...s, d: clipPath(s.d, box) })).filter((s) => s.d);
}

function Provinces({ shapes: all, province = plainProvince, outlined = [], box }: ProvincesProps & { shapes: ProvinceShape[] }) {
  const shapes = clipShapes(all, box);
  const land = useLand(box);
  return (
    <g strokeWidth={0.7} strokeLinejoin="round">
      {shapes.map((s) => land(s.code, province(s)))}
      {/* On top, so that no neighbour covers them. */}
      {shapes
        .filter((s) => outlined.includes(s.code))
        .map((s) => land(s.code, <path key={s.code} d={s.d} className="pointer-events-none fill-none stroke-foreground" strokeWidth={1.8} />))}
    </g>
  );
}
