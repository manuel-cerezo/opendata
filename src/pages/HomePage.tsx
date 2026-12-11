import { useMemo, useState, type MouseEvent, type ReactNode, type SVGProps } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CanaryInset, MapBase } from "@/components/map/MapBase";
import { MapViewport } from "@/components/map/MapViewport";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import { PROVINCES } from "@/constants/provinces";
import { track } from "@/lib/analytics";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import type { Reservoir } from "@/lib/api/embalses";
import { basinPath, compareText, fillPercent, formatVolume, groupByBasin, type Basin } from "@/lib/embalses";
import { useReservoirs, useUnemploymentMap } from "@/lib/queries";
import { BASIN_SHAPES, dotAt, project, reservoirDots, type ProvinceShape } from "@/lib/spainMap";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const LAYERS = { agua: "Agua embalsada", paro: "Tasa de paro" } as const;
type Layer = keyof typeof LAYERS;

/** Reservoirs named on the map, with where their label goes (in map units). */
const LABELS: Record<string, [dx: number, dy: number, anchor: "start" | "end"]> = {
  "La Serena": [13, -6, "start"],
  Alcántara: [-6, -12, "end"],
  Almendra: [-6, -10, "end"],
  Buendía: [8, -8, "start"],
  Mequinenza: [6, -9, "start"],
};

/** Smaller ones are left to the list of reservoirs. */
const MIN_CAPACITY = 8;

/** How far from a circle the pointer still counts, in CSS pixels. Fingers need more room. */
const TOLERANCE = { mouse: 4, touch: 14 };

/** Lower bound of each tint, in percentage points. */
const RAMP = [0, 6, 8, 11, 15];

const rampColor = (rate: number) => `var(--ramp-${RAMP.filter((from) => rate >= from).length})`;

const rateFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const provinceName = new Map(PROVINCES.map((p) => [p.code, p.name]));

export default function HomePage() {
  useDocumentMeta(
    "",
    "El mapa de los datos abiertos de España: cuánta agua hay en cada embalse, el paro por provincias, indicadores del INE y elecciones.",
  );
  const [params, setParams] = useSearchParams();
  const layer: Layer = params.get("capa") === "paro" ? "paro" : "agua";
  // A reservoir, a basin or a province, depending on the layer.
  const [selected, setSelected] = useState<string | null>(null);

  function select(id: string | null) {
    setSelected(id);
    if (id) track("map_place_selected", { layer, place: id });
  }

  function show(next: Layer) {
    track("map_layer_changed", { layer: next });
    setSelected(null);
    setParams(next === "agua" ? {} : { capa: next }, { replace: true, preventScrollReset: true });
  }

  const Current = layer === "agua" ? WaterLayer : UnemploymentLayer;
  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-sea md:block">
      <Current selected={selected} onSelect={select} />
      <div className="grid grid-cols-2 gap-1.5 p-3 text-[15px] md:absolute md:bottom-5 md:left-5 md:w-60 md:grid-cols-1 md:p-0" role="group" aria-label="Capa del mapa">
        {Object.entries(LAYERS).map(([key, label]) => (
          <button
            key={key}
            onClick={() => show(key as Layer)}
            aria-pressed={layer === key}
            className="border border-fg bg-bg px-3 py-1.5 text-left text-fg transition-colors hover:bg-land aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-light dark:aria-pressed:text-dark"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface LayerProps {
  selected: string | null;
  onSelect: (id: string | null) => void;
}

/** Under the map on phones; otherwise, over the ocean. */
function Legend({ children }: { children: ReactNode }) {
  return (
    <div
      aria-live="polite"
      className="min-h-44 border-y border-fg bg-bg p-4 leading-snug md:absolute md:left-5 md:top-5 md:z-10 md:min-h-60 md:w-60 md:border"
    >
      {children}
    </div>
  );
}

function LegendTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-2 text-[28px] leading-[1.06] text-fg">{children}</h1>;
}

function LegendLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="mt-2 mr-5 inline-block font-semibold text-accent underline underline-offset-3 md:mr-0 md:block">
      {children}
    </Link>
  );
}

function BackToSpain({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="mt-2 mr-5 font-semibold text-accent underline underline-offset-3">
      Volver a España
    </button>
  );
}

function SpainMap({ label, children, onInteractionStart, ...events }: SVGProps<SVGSVGElement> & { label: string; onInteractionStart: () => void }) {
  return (
    <MapViewport label={label} onInteractionStart={onInteractionStart} {...events}>
      {/* Too heavy for the prerendered HTML. */}
      {!import.meta.env.SSR && children}
      <Graticule />
    </MapViewport>
  );
}

/** Meridians and parallels every two degrees, beyond the edges for wide screens. */
function Graticule() {
  const meridians = Array.from({ length: 22 }, (_, i) => project({ lon: -28 + i * 2, lat: 0 }).x);
  const parallels = Array.from({ length: 12 }, (_, i) => project({ lon: 0, lat: 28 + i * 2 }).y);
  const d = [
    ...meridians.map((x) => `M${x.toFixed(1)} -400V900`),
    ...parallels.map((y) => `M-600 ${y.toFixed(1)}H1400`),
  ].join("");
  return <path d={d} className="pointer-events-none fill-none stroke-fg" strokeOpacity={0.12} strokeWidth={0.6} />;
}

function WaterLayer({ selected, onSelect }: LayerProps) {
  const navigate = useNavigate();
  const { data, isError, error, refetch } = useReservoirs();
  const dots = useMemo(
    () => reservoirDots((data?.reservoirs ?? []).filter((r) => r.capacity >= MIN_CAPACITY)),
    [data],
  );
  const basins = useMemo(() => groupByBasin(data?.reservoirs ?? []), [data]);
  const [hover, setHover] = useState<Hover<Place> | null>(null);

  const reservoir = data?.reservoirs.find((r) => r.slug === selected);
  const basin = basins.find((b) => b.name === selected);

  function placeAt(e: MouseEvent<SVGSVGElement>): Place | null {
    const matrix = e.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    const isMouse = "pointerType" in e.nativeEvent && e.nativeEvent.pointerType === "mouse";
    const dot = dotAt(dots, x, y, (isMouse ? TOLERANCE.mouse : TOLERANCE.touch) * matrix.a);
    if (dot) return { reservoir: dot.reservoir };
    const name = e.target instanceof Element ? e.target.getAttribute("data-basin") : null;
    const over = basins.find((b) => b.name === name);
    return over ? { basin: over } : null;
  }

  function pick(e: MouseEvent<SVGSVGElement>) {
    const place = placeAt(e);
    onSelect(place && (place.reservoir ? place.reservoir.slug : place.basin.name));
    // Keep native links for modifier clicks, and the larger hit area around
    // small circles for ordinary clicks and fingers, even over a basin link.
    if (place && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      navigate(place.reservoir ? `/embalses/${place.reservoir.slug}` : basinPath(place.basin.name));
    }
  }

  // Memoised because the mouse renders this component continuously.
  const base = useMemo(
    () => (
      <>
        <MapBase />
        <CanaryInset />
      </>
    ),
    [],
  );
  const circles = useMemo(
    () => (
      <g className="cursor-pointer">
        {dots.map(({ reservoir: r, x, y, radius, waterRadius }) => (
          <Link key={r.id} to={`/embalses/${r.slug}`} aria-label={`Abrir el embalse de ${r.name}`}>
            <circle
              cx={x}
              cy={y}
              r={radius}
              className={`fill-surface ${r.slug === selected ? "stroke-fg" : "stroke-water-line"}`}
              strokeWidth={r.slug === selected ? 2.4 : 0.9}
            />
            <circle cx={x} cy={y} r={waterRadius} className="fill-water" />
          </Link>
        ))}
      </g>
    ),
    [dots, selected],
  );

  const marked = [basin?.name, hover && (hover.item.reservoir?.basin ?? hover.item.basin?.name)];

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        onClickCapture={pick}
        {...hoverHandlers(placeAt, setHover)}
        label="Mapa de los embalses de España. Pulsa en una cuenca o un embalse para abrir su página. La misma información está, en forma de lista, en la página de embalses."
      >
        {base}
        <g className="cursor-pointer" strokeLinejoin="round">
          {BASIN_SHAPES.map(({ name, d }) => (
            <Link key={name} to={basinPath(name)} aria-label={`Abrir la cuenca ${name}`}>
              <path
                data-basin={name}
                d={d}
                className={marked.includes(name) ? "fill-water/20 stroke-water-line" : "fill-transparent"}
              />
            </Link>
          ))}
        </g>
        {circles}
        {dots.map(({ reservoir: r, x, y }) => {
          const label = LABELS[r.name];
          if (!label) return null;
          const [dx, dy, anchor] = label;
          return (
            <text key={r.id} x={x + dx} y={y + dy} textAnchor={anchor} className="map-label">
              {r.name}
            </text>
          );
        })}
      </SpainMap>

      <Legend>
        {reservoir ? (
          <>
            <LegendTitle>{reservoir.name}</LegendTitle>
            <p>{levelText(reservoir)}</p>
            <LegendLink to={`/embalses/${reservoir.slug}`}>Ver la ficha</LegendLink>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : basin ? (
          <>
            <LegendTitle>{basin.name}</LegendTitle>
            <p>{levelText(basin)}</p>
            <LegendLink to={basinPath(basin.name)}>
              Ver sus {basin.reservoirs.length} embalses
            </LegendLink>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data ? (
          <>
            <LegendTitle>Los embalses están al {Math.round(fillPercent(data.totals))}&nbsp;%</LegendTitle>
            <p>
              Guardan {formatVolume(data.totals.water)} de los {formatVolume(data.totals.capacity)}&nbsp;hm³ que caben.
              {data.totals.weekChange !== null && ` Son ${compareText(data.totals.weekChange)} la semana pasada.`}
            </p>
            <div className="mt-3 flex items-center gap-3 border-t border-land-line pt-3 text-sm">
              <svg viewBox="0 0 46 46" className="w-10 shrink-0" aria-hidden="true">
                <circle cx="23" cy="23" r="21" className="fill-surface stroke-water-line" />
                <circle cx="23" cy="23" r="14" className="fill-water" />
              </svg>
              El círculo es lo que cabe. El relleno, lo que hay.
            </div>
            <p className="mt-3 text-sm text-muted">Pulsa para abrir sus datos. Arrastra para mover el mapa y usa + y − para acercarlo.</p>
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
      </Legend>

      {hover && (
        <MapTooltip at={hover}>
          <TooltipTitle>{hover.item.reservoir?.name ?? hover.item.basin?.name}</TooltipTitle>
          <VolumeText of={hover.item.reservoir ?? hover.item.basin} />
          {hover.item.reservoir && <p className="text-muted">Cuenca: {hover.item.reservoir.basin}</p>}
          {hover.item.basin && <p className="text-muted">{hover.item.basin.reservoirs.length} embalses</p>}
        </MapTooltip>
      )}
    </>
  );
}

/** What the mouse can be over in the water layer. */
type Place = { reservoir: Reservoir; basin?: undefined } | { basin: Basin; reservoir?: undefined };

type Volume = Pick<Reservoir, "water" | "capacity">;

function levelText(of: Volume): string {
  return `Está al ${Math.round(fillPercent(of))} %: guarda ${formatVolume(of.water)} de los ${formatVolume(of.capacity)} hm³ que le caben.`;
}

function VolumeText({ of }: { of: Volume }) {
  return (
    <p className="tabular-nums">
      <strong className="font-semibold">{Math.round(fillPercent(of))} %</strong>, {formatVolume(of.water)} de{" "}
      {formatVolume(of.capacity)} hm³
    </p>
  );
}

function UnemploymentLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useUnemploymentMap();
  const rate = selected !== null ? data?.rates[selected] : undefined;

  const [hover, setHover] = useState<Hover<string> | null>(null);
  const hoverRate = hover ? data?.rates[hover.item] : undefined;

  const province = (s: ProvinceShape) => {
    const value = data?.rates[s.code];
    return (
      <path
        key={s.code}
        data-province={s.code}
        d={s.d}
        fill={value === undefined ? "var(--land)" : rampColor(value)}
        stroke="var(--ramp-line)"
        className="cursor-pointer"
      />
    );
  };
  const provinceAt = (e: MouseEvent<SVGSVGElement>) =>
    e.target instanceof Element ? e.target.getAttribute("data-province") : null;
  const outlined = [selected, hover?.item];

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        label="Mapa de la tasa de paro por provincias"
        onClick={(e) => onSelect(provinceAt(e))}
        {...hoverHandlers(provinceAt, setHover)}
      >
        <MapBase province={province} outlined={outlined} />
        <CanaryInset province={province} outlined={outlined} />
      </SpainMap>

      <Legend>
        {data && selected !== null && rate !== undefined ? (
          <>
            <LegendTitle>{provinceName.get(selected)}</LegendTitle>
            <p>
              Su tasa de paro es del {rateFmt.format(rate)}&nbsp;%. {compareRate(rate - data.spain)}
            </p>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data ? (
          <>
            <LegendTitle>El paro, provincia a provincia</LegendTitle>
            <p>
              La media de España es del {rateFmt.format(data.spain)}&nbsp;% ({formatEuroPeriod(data.period)}).
            </p>
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        <div className="mt-4 flex text-xs">
          {RAMP.map((from, i) => (
            <span key={from} className="flex-1">
              <span
                className="mb-1 block h-3 border-y border-l border-fg last:border-r"
                style={{ background: `var(--ramp-${i + 1})` }}
              />
              {from}
              {i === RAMP.length - 1 && " %"}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Fuente: INE, Encuesta de Población Activa.</p>
      </Legend>

      {hover && data && hoverRate !== undefined && (
        <MapTooltip at={hover}>
          <TooltipTitle>{provinceName.get(hover.item)}</TooltipTitle>
          <p>
            <strong className="font-semibold">{rateFmt.format(hoverRate)} %</strong> de paro
          </p>
          <p className="text-muted">{compareRate(hoverRate - data.spain)}</p>
        </MapTooltip>
      )}

      {data && (
        <ul className="sr-only">
          {PROVINCES.map((p) => (
            <li key={p.code}>
              {p.name}: {rateFmt.format(data.rates[p.code])} %
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function compareRate(points: number): string {
  if (Math.abs(points) < 0.05) return "Es igual que la media.";
  return `Son ${rateFmt.format(Math.abs(points))} puntos ${points > 0 ? "más" : "menos"} que la media.`;
}

function Waiting({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return <p className="text-muted">Cargando el mapa…</p>;
  return (
    <div role="alert">
      <p>{error}</p>
      <button onClick={onRetry} className="mt-2 font-semibold text-accent underline underline-offset-3">
        Reintentar
      </button>
    </div>
  );
}
