import { useMemo, useRef, useState, type PointerEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { Reservoir } from "@/lib/api/embalses";
import { fillPercent, formatVolume, profileLayout, type ProfileBasin, type ProfileSlice } from "@/lib/embalses";

const WIDTH = 1000;
const HEIGHT = 300;
const GAP = 5;
/** Basins narrower than this share of the chart go unlabelled (they are listed below it). */
const MIN_LABEL_WIDTH = 100;

/** Outline of the water in a basin: one step per reservoir. */
function waterPath(basin: ProfileBasin): string {
  const steps = basin.slices.map((s) => {
    const y = HEIGHT * (1 - Math.min(100, fillPercent(s.reservoir)) / 100);
    return `V${y.toFixed(1)}H${(s.x + s.width).toFixed(2)}`;
  });
  return `M${basin.x.toFixed(2)} ${HEIGHT}${steps.join("")}V${HEIGHT}Z`;
}

function sliceAt(basins: ProfileBasin[], x: number): ProfileSlice | null {
  const basin = basins.find((b) => x >= b.x && x <= b.x + b.width);
  return basin?.slices.find((s) => x <= s.x + s.width) ?? null;
}

/**
 * Every reservoir as a slice: as wide as its capacity, as blue as it is full.
 * It is a picture for pointers; keyboard and screen readers get the same data
 * from the basin and reservoir lists of the page.
 */
export function WaterProfile({ reservoirs }: { reservoirs: Reservoir[] }) {
  const navigate = useNavigate();
  const boxRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef("mouse");
  const [active, setActive] = useState<ProfileSlice | null>(null);
  const basins = useMemo(() => profileLayout(reservoirs, WIDTH, GAP), [reservoirs]);

  function pick(clientX: number): ProfileSlice | null {
    const box = boxRef.current!.getBoundingClientRect();
    return sliceAt(basins, ((clientX - box.left) / box.width) * WIDTH);
  }

  function onPointer(e: PointerEvent) {
    // On touch, the click decides (see below): a moving finger is scrolling.
    if (e.pointerType === "mouse") setActive(pick(e.clientX));
  }

  return (
    <div>
      <div
        ref={boxRef}
        className="relative cursor-pointer"
        onPointerMove={onPointer}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
        onPointerDown={(e) => (lastPointer.current = e.pointerType)}
        onClick={(e) => {
          const slice = pick(e.clientX);
          const isSecondTap = slice !== null && slice.reservoir.id === active?.reservoir.id;
          // A thin slice is hard to hit with a finger: the first tap only names it.
          if (slice && (lastPointer.current === "mouse" || isSecondTap)) {
            navigate(`/embalses/${slice.reservoir.slug}`);
          } else {
            setActive(slice);
          }
        }}
      >
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          shapeRendering="crispEdges"
          className="block h-56 w-full border border-fg bg-sea md:h-72"
          role="img"
          aria-label={`Nivel de ${reservoirs.length} embalses agrupados por cuenca`}
        >
          {basins.map((b) => (
            <g key={b.name}>
              <rect x={b.x} width={b.width} height={HEIGHT} className="fill-land" />
              <path d={waterPath(b)} className="fill-water" />
            </g>
          ))}
          {active && (
            <rect
              x={active.x}
              width={Math.max(active.width, 2)}
              height={HEIGHT}
              className="fill-fg"
              opacity={0.35}
            />
          )}
        </svg>
        {active && <Tooltip slice={active} />}
      </div>

      <div className="relative mt-2 h-10" aria-hidden="true">
        {basins
          .filter((b) => b.width >= MIN_LABEL_WIDTH)
          .map((b) => (
            <div
              key={b.name}
              className="absolute text-[11px] leading-tight sm:text-xs"
              style={{ left: `${b.x / 10}%`, width: `${b.width / 10}%` }}
            >
              <p className="truncate font-heading text-[13px] font-medium italic text-water-line sm:text-[15px]">{b.name}</p>
              <p className="tabular-nums text-muted">{Math.round(fillPercent(b))} %</p>
            </div>
          ))}
      </div>

      <div className="flex gap-5 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 bg-water" /> Agua
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 border border-land-line bg-land" /> Vacío
        </span>
      </div>
    </div>
  );
}

function Tooltip({ slice }: { slice: ProfileSlice }) {
  const { reservoir, x, width } = slice;
  const center = (x + width / 2) / 10;
  return (
    <div
      className="pointer-events-none absolute top-2 w-max max-w-56 border border-fg bg-bg px-3 py-2 text-xs text-muted"
      style={center > 50 ? { right: `${100 - center + 1}%` } : { left: `${center + 1}%` }}
    >
      <p className="text-sm font-semibold text-fg">{reservoir.name}</p>
      <p>{reservoir.basin}</p>
      <p className="tabular-nums">
        {Math.round(fillPercent(reservoir))} %, {formatVolume(reservoir.water)} de{" "}
        {formatVolume(reservoir.capacity)} hm³
      </p>
    </div>
  );
}
