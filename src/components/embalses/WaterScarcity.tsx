import { Link } from "react-router-dom";
import type { Scarcity, ScarcityDistrict, ScarcityUnit } from "@/lib/api/escasez";
import { basinPath, ofBasin } from "@/lib/embalses";
import {
  SCENARIOS,
  countScenarios,
  districtOfBasin,
  districtOfIsland,
  districtShort,
  districtSummary,
  formatIndex,
  longDate,
  scarcitySummary,
  scenarioInfo,
  sinceText,
  worstFirst,
} from "@/lib/escasez";
import { formatMonth } from "@/lib/groundwater";
import { ISLAND_ZONES, islandPath, type IslandZone } from "@/lib/islands";
import { useScarcity } from "@/lib/queries";

const LINK = "underline underline-offset-2 hover:text-accent";

interface WaterScarcityProps {
  /** Reservoir basin; all the districts of the report when missing. */
  basin?: string;
  /** Or Ceuta or Melilla. */
  island?: IslandZone;
}

/**
 * Scarcity scenario of each territorial unit, from the last monthly report of
 * the drought observatory. Quietly absent if the file fails or the report
 * doesn't cover the basin (those of the regions).
 */
export function WaterScarcity({ basin, island }: WaterScarcityProps) {
  const { data } = useScarcity();
  if (!data) return null;
  if (!basin && !island) return <AllDistricts data={data} />;
  const district = island ? districtOfIsland(data, island) : districtOfBasin(data, basin!);
  return district ? <OneDistrict data={data} district={district} /> : null;
}

function Header({ data }: { data: Scarcity }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
      <h2 className="text-2xl text-foreground">Escasez de agua</h2>
      <p className="border border-foreground px-2 py-0.5 text-sm font-semibold text-foreground">
        Situación a {longDate(data.date)}
        {data.updated && <span className="font-normal text-muted"> · publicada el {longDate(data.updated)}</span>}
      </p>
    </div>
  );
}

const EXPLANATION =
  "Cada mes, el Observatorio Nacional de la Sequía mira si hay agua para lo que se usa en cada zona de la cuenca —beber, regar, la industria— y la pone en uno de cuatro escenarios. Cuanto peor es, más medidas manda tomar el plan de sequía de la cuenca, como dar menos agua para regar.";

function AllDistricts({ data }: { data: Scarcity }) {
  return (
    <section id="escasez" className="mt-10 scroll-mt-4">
      <Header data={data} />
      <p className="mt-1 max-w-2xl text-muted">
        {EXPLANATION} {scarcitySummary(data)}
      </p>
      <Legend />
      <ul className="mt-3 border-t border-foreground">
        {data.districts.map((district) => (
          <DistrictRow key={district.code} data={data} district={district} />
        ))}
      </ul>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Solo están las cuencas que gestiona el Estado, Ceuta y Melilla. Las de las comunidades autónomas, como Galicia
        Costa o las de Cataluña y el País Vasco, tienen sus propios informes.
      </p>
      <Note data={data} />
    </section>
  );
}

function OneDistrict({ data, district }: { data: Scarcity; district: ScarcityDistrict }) {
  return (
    <section id="escasez" className="mt-10 scroll-mt-4">
      <Header data={data} />
      <p className="mt-1 max-w-2xl text-muted">
        {EXPLANATION} {districtSummary(district, data.date)}
      </p>
      <Legend />
      <UnitList units={district.units} months={data.months} foldNormal />
      <Note data={data} />
    </section>
  );
}

function Legend() {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
      {SCENARIOS.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <Swatch color={s.color} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

const Swatch = ({ color }: { color: string }) => (
  <span className="inline-block h-3 w-3 shrink-0 border border-foreground/30" style={{ background: color }} aria-hidden="true" />
);

/** Where the district leads: its reservoirs, or the page of Ceuta or Melilla. */
function districtPath(district: ScarcityDistrict): string {
  const zone = ISLAND_ZONES.find((z) => `ES${z.code}` === district.code);
  return zone ? islandPath(zone) : basinPath(district.name);
}

function DistrictRow({ data, district }: { data: Scarcity; district: ScarcityDistrict }) {
  const count = countScenarios(district.units);
  const segments = [...SCENARIOS].reverse().filter((s) => count[s.key] > 0);
  return (
    <li className="border-b border-border">
      <details className="group">
        <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-2 hover:bg-land sm:grid-cols-[13rem_1fr_14rem] [&::-webkit-details-marker]:hidden">
          <span className="font-heading text-lg font-medium italic leading-tight text-water-line">
            <span className="mr-1.5 inline-block text-sm not-italic text-muted transition-transform group-open:rotate-90" aria-hidden="true">
              ▸
            </span>
            {district.name}
          </span>
          <span className="text-right text-sm tabular-nums text-muted sm:order-last">{districtShort(district)}</span>
          <span className="col-span-2 flex h-3 w-full gap-px sm:col-span-1" aria-hidden="true">
            {segments.map((s) => (
              <span key={s.key} style={{ flexGrow: count[s.key], flexBasis: 0, background: s.color }} />
            ))}
          </span>
        </summary>
        <div className="pb-4">
          <UnitList units={district.units} months={data.months} />
          <Link to={districtPath(district)} className="mt-2 inline-block text-sm font-semibold text-accent underline underline-offset-3">
            {ISLAND_ZONES.some((z) => `ES${z.code}` === district.code) ? `El agua de ${district.name}` : `Los embalses ${ofBasin(district.name)}`}
          </Link>
        </div>
      </details>
    </li>
  );
}

/**
 * Every unit, the worst first, with its last twelve months. With foldNormal,
 * those in normal scenario stay folded when there are others: they are in the
 * HTML, but the list doesn't push the reservoirs down.
 */
function UnitList({ units, months, foldNormal = false }: { units: ScarcityUnit[]; months: string[]; foldNormal?: boolean }) {
  const sorted = worstFirst(units);
  const normal = sorted.filter((u) => u.scenario === "normalidad");
  const fold = foldNormal && normal.length > 2 && normal.length < sorted.length;
  const shown = fold ? sorted.filter((u) => u.scenario !== "normalidad") : sorted;
  return (
    <>
      <ul className="mt-3 border-t border-border">
        {shown.map((unit) => (
          <UnitRow key={unit.code} unit={unit} months={months} />
        ))}
      </ul>
      {fold && (
        <details className="group border-b border-border">
          <summary className="cursor-pointer list-none py-1.5 text-sm font-semibold text-accent [&::-webkit-details-marker]:hidden">
            <span className="mr-1.5 inline-block transition-transform group-open:rotate-90" aria-hidden="true">
              ▸
            </span>
            Y {normal.length} zonas en normalidad
          </summary>
          <ul className="border-t border-border">
            {normal.map((unit) => (
              <UnitRow key={unit.code} unit={unit} months={months} />
            ))}
          </ul>
        </details>
      )}
      <p className="mt-2 text-xs text-muted">
        Cada cuadro es un mes, de {formatMonth(months[0])} a {formatMonth(months.at(-1)!)}.
      </p>
    </>
  );
}

const NO_DATA = "var(--neighbour)";

/** The months as hard stops of one gradient, 11 px each, joining the months in the same scenario. */
function stripBackground(scenarios: ScarcityUnit["scenarios"]): string {
  const color = (s: ScarcityUnit["scenarios"][number]) => (s === null ? NO_DATA : SCENARIOS[s].color);
  const runs: { color: string; from: number; to: number }[] = [];
  scenarios.forEach((s, i) => {
    const last = runs.at(-1);
    if (last && last.color === color(s)) last.to = i + 1;
    else runs.push({ color: color(s), from: i, to: i + 1 });
  });
  if (runs.length === 1) return runs[0].color;
  return `linear-gradient(90deg,${runs.map((r) => `${r.color} ${r.from * 11}px ${r.to * 11}px`).join(",")})`;
}

function UnitRow({ unit, months }: { unit: ScarcityUnit; months: string[] }) {
  const info = scenarioInfo(unit.scenario);
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-b border-border py-1.5 text-sm sm:grid-cols-[1fr_16rem_auto]">
      <span className="text-foreground">{unit.name}</span>
      <span className="flex items-center gap-1.5 justify-self-end whitespace-nowrap text-foreground sm:justify-self-start">
        <Swatch color={info.color} />
        <span>
          <span className="font-semibold">{info.label}</span>{" "}
          <span className="text-muted">{sinceText(unit, months)}</span>
        </span>
      </span>
      <span className="col-span-2 flex items-center gap-2 sm:col-span-1 sm:justify-self-end">
        <span className="scarcity-strip" style={{ background: stripBackground(unit.scenarios) }} aria-hidden="true" />
        <span className="w-8 text-right tabular-nums text-muted" title="Índice de escasez">
          {formatIndex(unit.index)}
        </span>
      </span>
    </li>
  );
}

function Note({ data }: { data: Scarcity }) {
  return (
    <>
      <p className="mt-4 max-w-2xl text-sm text-muted">
        El número es el índice de escasez del último mes: va de 0 a 1, y cuanto más bajo, menos agua hay para lo que se
        usa. El escenario no sale solo de él: los planes de sequía tienen reglas para entrar y salir de cada uno, así que
        una zona puede seguir en emergencia unos meses aunque su índice ya haya mejorado.
      </p>
      <p className="mt-3 max-w-2xl text-xs leading-relaxed text-muted">
        Origen de los datos:{" "}
        <a href={data.source.page} target="_blank" rel="noreferrer" className={LINK}>
          Observatorio Nacional de la Sequía
        </a>
        , del Ministerio para la Transición Ecológica y el Reto Demográfico,{" "}
        <a href={data.source.report ?? data.source.page} target="_blank" rel="noreferrer" className={LINK}>
          informe de seguimiento de {formatMonth(data.report)}
        </a>
        , con la situación a {longDate(data.date)} (escenarios del{" "}
        <a href={data.source.annex} target="_blank" rel="noreferrer" className={LINK}>
          anexo 3
        </a>
        ). Son las unidades territoriales de escasez de los planes especiales de sequía. Nuestros datos en JSON:{" "}
        <a href="/data/escasez.json" download className={LINK}>
          escasez
        </a>
        .
      </p>
    </>
  );
}
