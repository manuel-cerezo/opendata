import { Suspense, useMemo } from "react";
import { IslandMap } from "@/components/embalses/IslandMap";
import type { TenerifeWorks } from "@/lib/api/captaciones";
import { formatNumber } from "@/lib/format";
import type { IslandZone } from "@/lib/islands";
import { lazyChart } from "@/lib/lazyChart";
import { useTenerifeWorks } from "@/lib/queries";
import { HM3_PER_YEAR, lastCommonYear, monthName, workDots, worksSummary, type WorkDot } from "@/lib/tenerifeWorks";

const TenerifeFlowChart = lazyChart(() => import("@/components/embalses/TenerifeFlowChart"));

const LINK = "underline underline-offset-2 hover:text-accent";
/** Closer to the shape of the island than the map at the top of the page. */
const MAP_RATIO = 1.35;

const DOT_CLASS: Record<WorkDot["kind"], string> = {
  galeria: "fill-water-line",
  pozo: "fill-(--series-rust)",
  manantial: "fill-(--series-ochre)",
};

/** Where the water of Tenerife comes from: the galleries, wells and springs of the island inventory. */
export function TenerifeWaterWorks({ zone }: { zone: IslandZone }) {
  const { data } = useTenerifeWorks();
  return data ? <WorksSection zone={zone} works={data} /> : null;
}

function WorksSection({ zone, works }: { zone: IslandZone; works: TenerifeWorks }) {
  const year = lastCommonYear(works);
  const working = {
    galerias: works.totals.galerias.find((t) => t.year === year)!.working,
    pozos: works.totals.pozos.find((t) => t.year === year)!.working,
  };
  const missingWellYears = works.totals.galerias.map((t) => t.year).filter((y) => !works.totals.pozos.some((t) => t.year === y));
  const first = works.totals.galerias[0].year;

  return (
    <section id="galerias-y-pozos" className="mt-10 max-w-2xl">
      <h2 className="text-2xl text-fg">Galerías, pozos y manantiales</h2>
      <p className="mt-1 text-[17px] leading-relaxed">
        Una galería es un túnel casi horizontal que entra en el monte, a veces varios kilómetros, hasta dar con el agua
        guardada en la roca. Un pozo baja en vertical hasta ella. Los manantiales son los sitios donde el agua sale sola.
      </p>
      {worksSummary(works).map((sentence) => (
        <p key={sentence} className="mt-3 text-[17px] leading-relaxed">
          {sentence}
        </p>
      ))}

      <h3 className="mt-6 text-xl text-fg">Cuánta agua sacan</h3>
      <p className="mb-3 mt-1 text-muted">
        Litros por segundo, de media, en cada año del inventario.
        {missingWellYears.length > 0 && ` Los pozos no tienen dato de ${missingWellYears.join(" ni de ")}.`}
      </p>
      <Suspense fallback={<div className="h-[280px]" />}>
        <TenerifeFlowChart
          galleries={works.totals.galerias}
          wells={works.totals.pozos}
          ariaLabel={`Caudal de las galerías y los pozos de Tenerife de ${first} a ${year}, en litros por segundo`}
        />
      </Suspense>

      <h3 className="mt-8 text-xl text-fg">Dónde están</h3>
      <p className="mb-3 mt-1 text-muted">
        Cada punto es una obra del inventario. El tamaño de los de colores sigue el agua que daban en {year}; los grises no
        daban agua ese año o no tienen dato.
      </p>
      <WorksMap zone={zone} works={works} />
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <LegendItem className="bg-water-line" label={`${formatNumber(working.galerias)} galerías con agua, de ${formatNumber(works.counts.galerias)}`} />
        <LegendItem className="bg-(--series-rust)" label={`${formatNumber(working.pozos)} pozos con agua, de ${formatNumber(works.counts.pozos)}`} />
        <LegendItem className="bg-(--series-ochre)" label={`${formatNumber(works.counts.manantiales)} manantiales`} />
        <LegendItem className="bg-muted/50" label="Sin agua o sin dato" />
      </ul>

      <p className="mt-4 text-sm text-muted">
        Son caudales medios: un pozo que bombea unas horas al día cuenta como si sacara su agua poco a poco, todo el día.
        Un litro por segundo durante un año son unos{" "}
        {HM3_PER_YEAR.toLocaleString("es-ES", { maximumFractionDigits: 4 })} hm³.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente:{" "}
        <a href={works.url} target="_blank" rel="noreferrer" className={LINK}>
          Consejo Insular de Aguas de Tenerife, datos.tenerife.es
        </a>{" "}
        (
        <a href={works.licenseUrl} target="_blank" rel="noreferrer" className={LINK}>
          CC BY
        </a>
        ), inventario de obras de captación de aguas subterráneas actualizado en {monthName(works.updated)}, con caudales de{" "}
        {first} a {year}.{" "}
        <a href="/data/captaciones-tenerife.json" download className={LINK}>
          Datos en JSON
        </a>
        .
      </p>
    </section>
  );
}

function LegendItem({ className, label }: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 rounded-full ${className}`} aria-hidden="true" />
      {label}
    </li>
  );
}

function WorksMap({ zone, works }: { zone: IslandZone; works: TenerifeWorks }) {
  const dots = useMemo(() => workDots(works), [works]);
  return (
    <IslandMap
      zone={zone}
      ratio={MAP_RATIO}
      tight
      label={`Mapa de Tenerife con ${formatNumber(works.counts.galerias)} galerías, ${formatNumber(works.counts.pozos)} pozos y ${formatNumber(works.counts.manantiales)} manantiales`}
    >
      {/* Thousands of dots: only in the browser, like the land under them. */}
      {!import.meta.env.SSR && (
        <g>
          {dots.map((d, i) => (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={d.radius}
              className={d.flowing || d.kind === "manantial" ? `${DOT_CLASS[d.kind]} opacity-85` : "fill-muted opacity-50"}
            />
          ))}
        </g>
      )}
    </IslandMap>
  );
}
