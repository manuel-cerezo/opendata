import { MapBase } from "@/components/map/MapBase";
import type { IslandZone } from "@/lib/islands";
import { ISLAND_SHAPES, PROVINCE_SHAPES, pathBox } from "@/lib/spainMap";

/** Shape of the map, as wide as the box of the place allows. */
const RATIO = 270 / 110;

/** The river basin district over its land, with a margin of sea. */
export function IslandMap({ zone }: { zone: IslandZone }) {
  const shape = ISLAND_SHAPES.find((s) => s.code === zone.code);
  if (!shape) return null;
  const box = pathBox(shape.d);
  // Ceuta and Melilla measure a few units: some coast around them gives a sense of scale.
  const margin = Math.max(box.width, box.height) * 0.15 + (box.width < 10 ? 6 : 2);
  let width = box.width + margin * 2;
  let height = box.height + margin * 2;
  if (width / height < RATIO) width = height * RATIO;
  else height = width / RATIO;
  const x = box.x + box.width / 2 - width / 2;
  const y = box.y + box.height / 2 - height / 2;

  return (
    <svg
      viewBox={`${x} ${y} ${width} ${height}`}
      // Lines as thick at any scale: Ceuta is drawn much closer than Baleares.
      className="w-full max-w-2xl border border-fg bg-sea [&_path]:[vector-effect:non-scaling-stroke]"
      role="img"
      aria-label={`Mapa de la demarcación hidrográfica ${zone.of}`}
    >
      {/* Too heavy for the prerendered HTML. */}
      {!import.meta.env.SSR &&
        (shape.inset ? (
          <g strokeWidth={0.7} strokeLinejoin="round">
            {PROVINCE_SHAPES.filter((s) => s.inset).map((s) => (
              <path key={s.code} d={s.d} className="fill-land stroke-land-line" />
            ))}
          </g>
        ) : (
          <MapBase />
        ))}
      <path
        d={shape.d}
        className="fill-none stroke-water-line"
        strokeWidth={1.5}
        strokeDasharray="4 2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
