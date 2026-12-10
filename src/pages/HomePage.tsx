import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CanaryInset, MapBase } from "@/components/map/MapBase";
import { PROVINCES } from "@/constants/provinces";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import { compareText, fillPercent, formatVolume } from "@/lib/embalses";
import { useReservoirs, useUnemploymentMap } from "@/lib/queries";
import { MAP_HEIGHT, MAP_WIDTH, dotAt, project, reservoirDots, type ProvinceShape } from "@/lib/spainMap";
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

/** How far from a circle a click still counts, in CSS pixels. */
const TOLERANCE = 14;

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
  // A reservoir or a province, depending on the layer.
  const [selected, setSelected] = useState<string | null>(null);

  function show(next: Layer) {
    setSelected(null);
    setParams(next === "agua" ? {} : { capa: next }, { replace: true, preventScrollReset: true });
  }

  const Current = layer === "agua" ? WaterLayer : UnemploymentLayer;
  return (
    <div className="relative flex flex-col overflow-hidden bg-sea md:block md:h-[max(34rem,calc(100dvh-3.5rem))]">
      <Current selected={selected} onSelect={setSelected} />
      <div className="grid gap-1.5 p-4 text-[15px] md:absolute md:bottom-5 md:left-5 md:w-60 md:p-0" role="group" aria-label="Capa del mapa">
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
      className="border-b border-fg bg-bg p-4 leading-snug md:absolute md:left-5 md:top-5 md:z-10 md:min-h-60 md:w-60 md:border"
    >
      {children}
    </div>
  );
}

function LegendTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-2 text-[28px] leading-[1.06] text-fg">{children}</h1>;
}

function BackToSpain({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="mt-2 block font-semibold text-accent underline underline-offset-3">
      Volver a España
    </button>
  );
}

interface SpainMapProps {
  label: string;
  children: ReactNode;
  onClick: (e: MouseEvent<SVGSVGElement>) => void;
}

function SpainMap({ label, children, onClick }: SpainMapProps) {
  return (
    <svg
      viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
      // Phones drop the ocean where the legend goes on wider screens.
      className="-ml-[40%] block w-[142%] max-w-none overflow-visible md:ml-0 md:h-full md:w-full"
      role="img"
      aria-label={label}
      onClick={onClick}
    >
      {children}
      <Graticule />
    </svg>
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

const plainProvince = (s: ProvinceShape) => <path key={s.code} d={s.d} className="fill-land stroke-land-line" />;

function WaterLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useReservoirs();
  const dots = useMemo(
    () => reservoirDots((data?.reservoirs ?? []).filter((r) => r.capacity >= MIN_CAPACITY)),
    [data],
  );
  const current = data?.reservoirs.find((r) => r.slug === selected);

  function pick(e: MouseEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    onSelect(dotAt(dots, x, y, TOLERANCE * matrix.a)?.reservoir.slug ?? null);
  }

  return (
    <>
      <SpainMap
        onClick={pick}
        label="Mapa de los embalses de España. La misma información está, en forma de lista, en la página de embalses."
      >
        <MapBase />
        <CanaryInset province={plainProvince} />
        <g className="cursor-pointer">
          {dots.map(({ reservoir: r, x, y, radius, waterRadius }) => (
            <g key={r.id}>
              <title>{`${r.name}: ${Math.round(fillPercent(r))} %`}</title>
              <circle
                cx={x}
                cy={y}
                r={radius}
                className={`fill-surface ${r.slug === selected ? "stroke-fg" : "stroke-water-line"}`}
                strokeWidth={r.slug === selected ? 2.4 : 0.9}
              />
              <circle cx={x} cy={y} r={waterRadius} className="fill-water" />
            </g>
          ))}
        </g>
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
        {current ? (
          <>
            <LegendTitle>{current.name}</LegendTitle>
            <p>
              Está al {Math.round(fillPercent(current))}&nbsp;%: guarda {formatVolume(current.water)} de los{" "}
              {formatVolume(current.capacity)}&nbsp;hm³ que le caben.
            </p>
            <Link
              to={`/embalses/${current.slug}`}
              className="mt-3 block font-semibold text-accent underline underline-offset-3"
            >
              Ver la ficha
            </Link>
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
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
      </Legend>
    </>
  );
}

function UnemploymentLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useUnemploymentMap();
  const rate = selected !== null ? data?.rates[selected] : undefined;

  const province = (s: ProvinceShape) => {
    const value = data?.rates[s.code];
    return (
      <path
        key={s.code}
        d={s.d}
        fill={value === undefined ? "var(--land)" : rampColor(value)}
        stroke={s.code === selected ? "var(--fg)" : "var(--ramp-line)"}
        strokeWidth={s.code === selected ? 2 : 0.7}
        className="cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(s.code);
        }}
      >
        {value !== undefined && <title>{`${provinceName.get(s.code)}: ${rateFmt.format(value)} %`}</title>}
      </path>
    );
  };

  return (
    <>
      <SpainMap label="Mapa de la tasa de paro por provincias" onClick={() => onSelect(null)}>
        <MapBase province={province} onTop={selected} />
        <CanaryInset province={province} />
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
