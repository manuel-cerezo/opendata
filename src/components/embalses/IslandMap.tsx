import type { ReactNode } from "react";
import { clipShapes, MapBase } from "@/components/map/MapBase";
import type { IslandZone } from "@/lib/islands";
import { grow, ISLAND_SHAPES, PROVINCE_SHAPES, pathBox } from "@/lib/spainMap";

/** Shape of the map, as wide as the box of the place allows. */
const RATIO = 270 / 110;

interface Props {
  zone: IslandZone;
  /** Width over height; the default leaves room for the sea around. */
  ratio?: number;
  /** Just a strip of sea around the land, to see what is drawn on it. */
  tight?: boolean;
  label?: string;
  /** Drawn on top, in the coordinates of the shape (those of the inset for Canarias). */
  children?: ReactNode;
}

/** The river basin district over its land, with a margin of sea. */
export function IslandMap({ zone, ratio = RATIO, tight = false, label, children }: Props) {
  const shape = ISLAND_SHAPES.find((s) => s.code === zone.code);
  if (!shape) return null;
  const box = pathBox(shape.d);
  // Ceuta and Melilla measure a few units: some coast around them gives a sense of scale.
  const margin = tight ? Math.max(box.width, box.height) * 0.04 : Math.max(box.width, box.height) * 0.15 + (box.width < 10 ? 6 : 2);
  let width = box.width + margin * 2;
  let height = box.height + margin * 2;
  if (width / height < ratio) width = height * ratio;
  else height = width / ratio;
  const x = box.x + box.width / 2 - width / 2;
  const y = box.y + box.height / 2 - height / 2;
  // Only the land of the frame (and a bit more, to hide the cut), so that it can go in the prerendered page.
  const frame = grow({ x, y, width, height }, Math.max(width, height) * 0.05);

  return (
    <svg
      viewBox={`${x} ${y} ${width} ${height}`}
      // Lines as thick at any scale: Ceuta is drawn much closer than Baleares.
      className="w-full max-w-2xl border border-foreground bg-sea [&_path]:[vector-effect:non-scaling-stroke]"
      role="img"
      aria-label={label ?? `Mapa de la demarcación hidrográfica ${zone.of}`}
    >
      {shape.inset ? (
        <g strokeWidth={0.7} strokeLinejoin="round">
          {clipShapes(PROVINCE_SHAPES.filter((s) => s.inset), frame).map((s) => (
            <path key={s.code} d={s.d} className="fill-land stroke-land-line" />
          ))}
        </g>
      ) : (
        <MapBase box={frame} />
      )}
      <path
        d={shape.d}
        className="fill-none stroke-water-line"
        strokeWidth={1.5}
        strokeDasharray="4 2"
        strokeLinejoin="round"
      />
      {children}
    </svg>
  );
}
