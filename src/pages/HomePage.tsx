import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AirportLayer } from "@/components/map/AirportLayer";
import { EarthquakeLayer } from "@/components/map/EarthquakeLayer";
import { FuelLayer } from "@/components/map/FuelLayer";
import { IslandZones } from "@/components/map/IslandZones";
import { CanaryInset, LandDefs, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MAP_TABLE_ID, MapTable } from "@/components/map/MapTable";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import { RainLayer } from "@/components/map/RainLayer";
import { RiverLayer } from "@/components/map/RiverLayer";
import { track } from "@/lib/analytics";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import type { Reservoir } from "@/lib/api/embalses";
import type { EarthquakeWindowDays } from "@/lib/api/terremotos";
import { basinPath, compareText, fillPercent, formatVolume, groupByBasin, type Basin } from "@/lib/embalses";
import type { CityReservoirs } from "@/lib/api/ceutaMelilla";
import { cityPercent, cityReservoirs, readingTime } from "@/lib/ceutaMelilla";
import { islandByCode, islandBySlug, islandPath, type IslandZone } from "@/lib/islands";
import { DEFAULT_LAYER, LAYERS, layerOf, MAP_READY_ID, OTHER_LAYERS, prefetchLayer, type Layer } from "@/lib/mapLayers";
import { useCityReservoirs, useReservoirs, useUnemploymentMap } from "@/lib/queries";
import { BASIN_SHAPES, dotAt, reservoirDots, type ProvinceShape } from "@/lib/spainMap";
import { compareRate, formatRate, provinceName } from "@/lib/unemployment";
import { useDocumentMeta } from "@/lib/useDocumentMeta";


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

export default function HomePage() {
  useDocumentMeta(
    "",
    "El mapa de los datos abiertos de España: el agua de cada embalse, la lluvia, los ríos, el paro, el precio de la gasolina, los aeropuertos y los terremotos.",
  );
  const [params, setParams] = useSearchParams();
  const layer = layerOf(params.get("capa"));
  // A reservoir, a basin or a province, depending on the layer.
  const [selected, setSelected] = useState<string | null>(null);
  const [quakeDays, setQuakeDays] = useState<EarthquakeWindowDays>(3);

  function select(id: string | null) {
    setSelected(id);
    if (id) track("map_place_selected", { layer, place: id });
  }

  function changeQuakeDays(days: EarthquakeWindowDays) {
    if (days === quakeDays) return;
    setQuakeDays(days);
    setSelected(null);
    track("map_quake_window_changed", { layer: "terremotos", days });
  }

  // The same data in a table, and what screen readers hear when the layer changes.
  const [tableOpen, setTableOpen] = useState(false);
  const tableButton = useRef<HTMLButtonElement>(null);
  const [announcement, setAnnouncement] = useState("");

  function show(next: Layer) {
    track("map_layer_changed", { layer: next });
    setSelected(null);
    setAnnouncement(`Capa del mapa: ${LAYERS[next][0].toLowerCase()}.${tableOpen ? " La tabla muestra ahora sus datos." : ""}`);
    setParams(next === DEFAULT_LAYER ? {} : { capa: next }, { replace: true, preventScrollReset: true });
  }

  // The files of the other layers are small: with them at hand, a button draws its layer at once.
  // Earthquakes come live from the IGN and weigh more: they are only requested when that layer is opened.
  const queryClient = useQueryClient();
  useEffect(() => {
    for (const key of Object.keys(LAYERS) as Layer[]) {
      if (key !== "terremotos") void prefetchLayer[key](queryClient);
    }
  }, [queryClient]);

  function toggleTable() {
    if (!tableOpen) track("map_table_opened", { layer });
    setTableOpen(!tableOpen);
  }

  function closeTable() {
    setTableOpen(false);
    tableButton.current?.focus();
  }

  const Current = PANELS[layer];
  const page = (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-sea md:block">
      {/* On phones the table covers the map and its legend, but not the buttons. */}
      <div className="relative flex min-h-0 flex-1 flex-col md:contents">
        {import.meta.env.SSR && <script dangerouslySetInnerHTML={{ __html: PICK_LAYER }} />}
        <LayerPanel layer={layer}>
          {layer === "terremotos" ? (
            <EarthquakeLayer selected={selected} onSelect={select} days={quakeDays} onDaysChange={changeQuakeDays} />
          ) : (
            <Current selected={selected} onSelect={select} />
          )}
        </LayerPanel>
        {/* In the prerendered page it goes at the end, with everything hidden (see below). */}
        {!import.meta.env.SSR && (
          <MapTable
            layer={layer}
            open={tableOpen}
            onClose={closeTable}
            quakeDays={quakeDays}
            onQuakeDaysChange={changeQuakeDays}
          />
        )}
      </div>
      <div className="flex gap-1.5 p-3 text-[15px] md:absolute md:bottom-5 md:left-5 md:w-60 md:flex-col md:p-0">
        <div className="grid flex-1 grid-cols-4 gap-1.5 md:grid-cols-1" role="group" aria-label="Capa del mapa">
          {Object.entries(LAYERS).map(([key, [label, short]]) => (
            <button
              key={key}
              type="button"
              data-layer={key}
              onClick={() => show(key as Layer)}
              aria-pressed={layer === key}
              className="border border-fg bg-bg px-1 py-1.5 text-center text-fg transition-colors hover:bg-land aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-light md:px-3 md:text-left dark:aria-pressed:text-dark"
            >
              <span className="md:hidden">{short}</span>
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </div>
        <button
          ref={tableButton}
          type="button"
          onClick={toggleTable}
          aria-expanded={tableOpen}
          aria-controls={MAP_TABLE_ID}
          title="Ver como tabla"
          className="flex w-11 shrink-0 items-center justify-center gap-2 border border-fg bg-bg py-1.5 text-fg transition-colors hover:bg-land aria-expanded:bg-land md:w-auto md:justify-start md:px-3"
        >
          <TableIcon />
          {/* Only the icon on phones, where the seven layers need the room. */}
          <span className="sr-only md:not-sr-only">Ver como tabla</span>
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      {/* What the prerendered page doesn't show goes last, so that what it shows is whole
          in the first paint, even if the browser paints the page before it has all of it. */}
      {import.meta.env.SSR && (
        <>
          <PrerenderedLayers />
          {/* The first paint waits for this (MAP_READY_ID, see prerender.tsx). */}
          <i id={MAP_READY_ID} hidden />
          <MapTable
            layer={layer}
            open={false}
            onClose={() => {}}
            quakeDays={quakeDays}
            onQuakeDaysChange={changeQuakeDays}
          />
          {/* The airports change once a month: their table goes in the prerendered HTML too, hidden. */}
          <MapTable layer="aeropuertos" open={false} onClose={() => {}} id="tabla-de-aeropuertos" />
          {/* Y la de terremotos, con la última instantánea del build. */}
          <MapTable
            layer="terremotos"
            open={false}
            onClose={() => {}}
            id="tabla-de-terremotos"
            quakeDays={quakeDays}
            onQuakeDaysChange={changeQuakeDays}
          />
        </>
      )}
    </div>
  );
  // In the prerendered page every layer draws the same land: it goes once.
  return import.meta.env.SSR ? <LandDefs>{page}</LandDefs> : page;
}

const PANELS: Record<Layer, (props: LayerProps) => ReactNode> = {
  agua: WaterLayer,
  paro: UnemploymentLayer,
  carburantes: FuelLayer,
  lluvia: RainLayer,
  rios: RiverLayer,
  aeropuertos: AirportLayer,
  terremotos: EarthquakeLayer,
};

/** The map and the legend of a layer. Its box doesn't count in the layout. */
function LayerPanel({ layer, children }: { layer: Layer; children: ReactNode }) {
  return (
    <div className="contents" data-capa-panel={layer}>
      {children}
    </div>
  );
}

// Cloudflare serves the same HTML for every ?capa=. The prerendered page carries
// the other layers, drawn with the data of the build, in <template>s, and two small
// scripts put the right one in place while the page is read, before the app: the
// first marks the layer of ?capa=, which hides the default one and leaves its button
// unpressed (index.css), and the second, after the buttons, swaps the layer and
// presses its button. The app then draws the same thing (routes.tsx waits for the
// file of the layer). Without scripts, the default layer stays.
const PICK_LAYER = `(function(){var c=new URLSearchParams(location.search).get("capa");if(${JSON.stringify(OTHER_LAYERS)}.indexOf(c)>=0)document.getElementById("root").setAttribute("data-capa",c)})()`;
const SWAP_LAYER = `(function(){var r=document.getElementById("root"),c=r.getAttribute("data-capa"),t=c&&r.querySelector('template[data-capa="'+c+'"]'),p=r.querySelector("[data-capa-panel]");if(!c)return;if(t&&p){p.replaceWith(t.content);r.querySelectorAll("[data-layer]").forEach(function(b){b.setAttribute("aria-pressed",String(b.getAttribute("data-layer")===c))})}r.removeAttribute("data-capa")})()`;

function PrerenderedLayers() {
  return (
    <>
      {OTHER_LAYERS.map((key) => {
        const Panel = PANELS[key];
        return (
          <template key={key} data-capa={key}>
            <LayerPanel layer={key}>
              <Panel selected={null} onSelect={() => {}} />
            </LayerPanel>
          </template>
        );
      })}
      <script dangerouslySetInnerHTML={{ __html: SWAP_LAYER }} />
    </>
  );
}

function TableIcon() {
  return (
    <svg viewBox="0 0 16 16" className="w-5 shrink-0 md:w-4" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="1.5" y="2.5" width="13" height="11" />
      <path d="M1.5 6h13M1.5 9.5h13M6 6v7.5" />
    </svg>
  );
}

function LegendLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="mt-2 mr-5 inline-block font-semibold text-accent underline underline-offset-3 md:mr-0 md:block">
      {children}
    </Link>
  );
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
  const island = islandBySlug(selected ?? undefined);
  // Ceuta and Melilla have the reading of the day of their reservoirs: only when one of them is shown.
  const { data: cities } = useCityReservoirs(island?.group === "ciudad" || hover?.item.island?.group === "ciudad");

  function placeAt(e: MouseEvent<SVGSVGElement>): Place | null {
    const matrix = e.currentTarget.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    const isMouse = "pointerType" in e.nativeEvent && e.nativeEvent.pointerType === "mouse";
    const dot = dotAt(dots, x, y, (isMouse ? TOLERANCE.mouse : TOLERANCE.touch) * matrix.a);
    if (dot) return { reservoir: dot.reservoir };
    const target = e.target instanceof Element ? e.target : null;
    const zone = islandByCode(target?.getAttribute("data-island") ?? "");
    if (zone) return { island: zone };
    const name = target?.getAttribute("data-basin");
    const over = basins.find((b) => b.name === name);
    return over ? { basin: over } : null;
  }

  function pick(e: MouseEvent<SVGSVGElement>) {
    const place = placeAt(e);
    onSelect(place && (place.reservoir?.slug ?? place.basin?.name ?? place.island?.slug ?? null));
    // Keep native links for modifier clicks, and the larger hit area around
    // small circles for ordinary clicks and fingers, even over a basin link.
    if (place && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      navigate(
        place.reservoir ? `/embalses/${place.reservoir.slug}` : place.basin ? basinPath(place.basin.name) : islandPath(place.island),
      );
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

  const marked = [basin?.name, island?.code, hover && (hover.item.reservoir?.basin ?? hover.item.basin?.name ?? hover.item.island?.code)];

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        onClickCapture={pick}
        {...hoverHandlers(placeAt, setHover)}
        label="Mapa de los embalses de España. Pulsa en una cuenca o un embalse para abrir su página. La misma información está en una tabla, con el botón «Ver como tabla»."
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
        <IslandZones marked={marked} />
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
        ) : island ? (
          <>
            <LegendTitle>{island.name}</LegendTitle>
            <p>No sale en el boletín semanal de embalses, que solo cubre la península.</p>
            <CityFillText zone={island} data={cities} />
            <LegendLink to={islandPath(island)}>{island.group === "ciudad" ? "Sus embalses y de dónde sale su agua" : "De dónde sale su agua"}</LegendLink>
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
            <div className="mt-2 flex items-center gap-3 text-sm">
              <svg viewBox="0 0 46 30" className="w-10 shrink-0" aria-hidden="true">
                <rect x="3" y="3" width="40" height="24" rx="10" className="fill-none stroke-water-line" strokeWidth="2" strokeDasharray="4 3" />
              </svg>
              Las islas, Ceuta y Melilla no salen en el boletín.
            </div>
            <p className="mt-3 text-sm text-muted">Pulsa para abrir sus datos. Arrastra para mover el mapa y usa + y − para acercarlo.</p>
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        {!!data?.missingReservoirs?.length && (
          <p className="mt-3 text-sm text-muted">
            Faltan lecturas de {data.missingReservoirs.length} embalses esta semana; las cifras y los círculos solo
            incluyen los que dieron dato. <Link to="/embalses" className="text-accent underline">Ver cuáles</Link>.
          </p>
        )}
      </Legend>

      {hover && (
        <MapTooltip at={hover}>
          <TooltipTitle>{hover.item.reservoir?.name ?? hover.item.basin?.name ?? hover.item.island?.name}</TooltipTitle>
          {hover.item.island ? (
            <>
              <CityFillText zone={hover.item.island} data={cities} short />
              <p className="text-muted">Fuera del boletín semanal</p>
            </>
          ) : (
            <VolumeText of={hover.item.reservoir ?? hover.item.basin} />
          )}
          {hover.item.reservoir && <p className="text-muted">Cuenca: {hover.item.reservoir.basin}</p>}
          {hover.item.basin && <p className="text-muted">{hover.item.basin.reservoirs.length} embalses</p>}
        </MapTooltip>
      )}
    </>
  );
}

/** «Sus embalses están al 47 %», for Ceuta and Melilla (see CityReservoirs). */
function CityFillText({ zone, data, short = false }: { zone: IslandZone; data: CityReservoirs | undefined; short?: boolean }) {
  const reservoirs = cityReservoirs(data, zone);
  const percent = cityPercent(reservoirs);
  if (!data || percent === null) return null;
  const subject = reservoirs.length === 1 ? "Su embalse está" : "Sus embalses están";
  if (short) return <p>{subject} al {Math.round(percent)} %</p>;
  return (
    <p className="mt-2">
      {subject} al {Math.round(percent)} %, según el SAIH Guadalquivir ({readingTime(data.updated)}; datos no contrastados).
    </p>
  );
}

/** What the mouse can be over in the water layer. */
type Place =
  | { reservoir: Reservoir; basin?: undefined; island?: undefined }
  | { basin: Basin; reservoir?: undefined; island?: undefined }
  | { island: IslandZone; reservoir?: undefined; basin?: undefined };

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
        label="Mapa de la tasa de paro por provincias. Pulsa en una provincia para ver su dato. La misma información está en una tabla, con el botón «Ver como tabla»."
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
              Su tasa de paro es del {formatRate(rate)}&nbsp;%. {compareRate(rate - data.spain)}
            </p>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data ? (
          <>
            <LegendTitle>El paro, provincia a provincia</LegendTitle>
            <p>
              La media de España es del {formatRate(data.spain)}&nbsp;% ({formatEuroPeriod(data.period)}).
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
            <strong className="font-semibold">{formatRate(hoverRate)} %</strong> de paro
          </p>
          <p className="text-muted">{compareRate(hoverRate - data.spain)}</p>
        </MapTooltip>
      )}
    </>
  );
}
