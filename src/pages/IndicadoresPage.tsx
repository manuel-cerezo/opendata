import { Suspense, useMemo } from "react";
import { Link } from "react-router-dom";
import { lazyChart } from "@/lib/lazyChart";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner, ErrorState } from "@/components/ui/States";
import { useIneSeries } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { indicatorsDescription } from "@/lib/pagesSeo";
import { formatNumber } from "@/lib/format";
import type { InePoint } from "@/lib/api/ine";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import { INE_THEMES, indicatorsByTheme, type IneIndicator } from "@/constants/ineIndicators";

const IneChart = lazyChart(() => import("@/components/charts/IneChart"));

function formatValue(value: number, indicator: IneIndicator): string {
  const scaled = value * (indicator.scale ?? 1);
  if (indicator.unit === "%") {
    const nf = new Intl.NumberFormat("es-ES", {
      minimumFractionDigits: indicator.decimals,
      maximumFractionDigits: indicator.decimals,
    });
    return `${nf.format(scaled)} %`;
  }
  // Counts (personas, transmisiones, …): thousands separator, no decimals.
  return formatNumber(Math.round(scaled));
}

/** Most recent observation with a value (the first series is the headline one). */
function latestPoint(points: InePoint[] = []) {
  for (let i = points.length - 1; i >= 0; i--) {
    const [period, value] = points[i];
    if (value != null) return { period, value };
  }
  return null;
}

function Indicator({ indicator }: { indicator: IneIndicator }) {
  const { data, isLoading, isError, error, refetch } = useIneSeries();

  const latest = useMemo(() => latestPoint(data?.[indicator.series[0].cod]), [data, indicator]);

  return (
    <article>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-xl leading-tight text-fg">{indicator.title}</h3>
        {latest && (
          <p className="whitespace-nowrap font-heading text-2xl font-medium leading-none text-fg">
            {formatValue(latest.value, indicator)}
          </p>
        )}
      </div>
      <div className="mb-3 mt-1 flex justify-between gap-4 text-sm leading-snug text-muted">
        <p>{indicator.description}</p>
        {latest && (
          <p className="max-w-32 shrink-0 text-right">
            {indicator.series.length > 1 && `${indicator.series[0].label}, `}
            {formatEuroPeriod(latest.period)}
          </p>
        )}
      </div>

      {isLoading && <Spinner label="Cargando serie del INE…" />}
      {isError && <ErrorState message={error.message} onRetry={() => refetch()} />}
      {data && (
        <Suspense fallback={<Spinner />}>
          <IneChart indicator={indicator} data={data} />
        </Suspense>
      )}

      <p className="mt-2 text-xs text-muted">{indicator.source}</p>
    </article>
  );
}

export default function IndicadoresPage() {
  const { data } = useIneSeries();
  useDocumentMeta("Indicadores de España: inflación, paro y PIB", indicatorsDescription(data));

  return (
    <div>
      <PageHeader
        title="Indicadores"
        description={
          <>
            La economía, el empleo, la población y la vivienda de España, con datos del{" "}
            <a
              href="https://www.ine.es/"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-accent"
            >
              Instituto Nacional de Estadística
            </a>
            .
          </>
        }
      />

      <nav
        aria-label="Temas"
        className="sticky top-0 z-10 -mx-5 mb-8 flex gap-1 overflow-x-auto border-b border-border bg-bg/90 px-5 py-2 backdrop-blur md:-mx-10 md:px-10"
      >
        {INE_THEMES.map((t) => (
          <a
            key={t.key}
            href={`#${t.key}`}
            className="whitespace-nowrap px-3 py-1.5 text-[15px] text-fg hover:text-accent"
          >
            {t.label}
          </a>
        ))}
      </nav>

      <div className="space-y-12">
        {INE_THEMES.map((theme) => (
          <section key={theme.key} id={theme.key} className="scroll-mt-24">
            <h2 className="mb-5 border-b border-fg pb-1.5 text-2xl text-fg">{theme.label}</h2>
            <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2">
              {indicatorsByTheme(theme.key).map((indicator) => (
                <Indicator key={indicator.id} indicator={indicator} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-10 text-xs text-muted">
        Series de la API del INE, que se comprueban cada día laborable. El último dato puede ser un
        avance y revisarse más adelante. Para compararlas con la media de la Unión Europea, mira{" "}
        <Link to="/europa" className="underline underline-offset-2 hover:text-accent">
          España frente a la UE
        </Link>
        .
      </p>
    </div>
  );
}
