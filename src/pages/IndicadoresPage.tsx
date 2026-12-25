import { Suspense, useMemo } from "react";
import { Link } from "react-router-dom";
import { lazyChart } from "@/lib/lazyChart";
import { PageHeader } from "@/components/ui/PageHeader";
import { Spinner, ErrorState } from "@/components/ui/States";
import { useIneSeries, useMortgageSeries } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { indicatorsDescription } from "@/lib/pagesSeo";
import { formatNumber } from "@/lib/format";
import type { InePoint } from "@/lib/api/ine";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import { INE_THEMES, indicatorsByTheme, isIne, type SeriesIndicator } from "@/constants/ineIndicators";
import { EURIBOR_PATH } from "@/lib/hipotecas";
import { PADRON_PATH } from "@/lib/padron";
import { HOUSING_PATH } from "@/lib/vivienda";
import { DEATHS_PATH } from "@/lib/defunciones";
import { OIL_PATH } from "@/lib/aceite";
import { BROADBAND_PATH } from "@/lib/bandaAncha";
import { FIRES_PATH } from "@/lib/incendios";
import { CRIME_PATH } from "@/lib/criminalidad";

const IneChart = lazyChart(() => import("@/components/charts/IneChart"));

function formatValue(value: number, indicator: SeriesIndicator): string {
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

type SeriesQuery = ReturnType<typeof useIneSeries>;

function Indicator({ indicator, query, from }: { indicator: SeriesIndicator; query: SeriesQuery; from: string }) {
  const { data, isLoading, isError, error, refetch } = query;

  const latest = useMemo(() => latestPoint(data?.[indicator.series[0].cod]), [data, indicator]);

  return (
    <article>
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-xl leading-tight text-foreground">{indicator.title}</h3>
        {latest && (
          <p className="whitespace-nowrap text-2xl font-medium leading-none text-foreground">
            {formatValue(latest.value, indicator)}
          </p>
        )}
      </div>
      <div className="mb-3 mt-1 flex justify-between gap-4 text-sm leading-snug text-muted">
        <p>{indicator.description}</p>
        {latest && (
          <p className="max-w-32 shrink-0 text-right">
            {indicator.series.length > 1 && `${indicator.series[0].label}, `}
            {latest.period.includes("-W") && "semana del "}
            {formatEuroPeriod(latest.period)}
          </p>
        )}
      </div>

      {isLoading && <Spinner label={`Cargando serie ${from}…`} />}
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
  const ine = useIneSeries();
  const mortgage = useMortgageSeries();
  const { data } = ine;
  // The Euríbor and the mortgage rate come from the Banco de España (OD-51), the rest from the INE.
  const sourceOf = (indicator: SeriesIndicator) =>
    isIne(indicator) ? { query: ine, from: "del INE" } : { query: mortgage, from: "del Banco de España" };
  useDocumentMeta("Indicadores de España: inflación, paro y PIB", indicatorsDescription(data));

  return (
    <div>
      <PageHeader
        title="Indicadores"
        description={
          <>
            La economía, el empleo, la población, la vivienda, las hipotecas y el turismo de España, con datos del{" "}
            <a
              href="https://www.ine.es/"
              target="_blank"
              rel="noreferrer"
              className="sv-link"
            >
              Instituto Nacional de Estadística
            </a>{" "}
            y del{" "}
            <a
              href="https://www.bde.es/"
              target="_blank"
              rel="noreferrer"
              className="sv-link"
            >
              Banco de España
            </a>
            .
          </>
        }
      />

      <nav
        aria-label="Temas"
        className="sticky top-0 z-10 -mx-5 mb-8 flex gap-1 overflow-x-auto border-b border-border bg-background/90 px-5 py-2 backdrop-blur md:-mx-10 md:px-10"
      >
        {INE_THEMES.map((t) => (
          <a
            key={t.key}
            href={`#${t.key}`}
            className="whitespace-nowrap px-3 py-1.5 text-[15px] text-foreground hover:text-accent"
          >
            {t.label}
          </a>
        ))}
      </nav>

      <div className="space-y-12">
        {INE_THEMES.map((theme) => (
          <section key={theme.key} id={theme.key} className="scroll-mt-24">
            <h2 className="mb-5 border-b border-foreground pb-1.5 text-2xl text-foreground">{theme.label}</h2>
            <div className="grid gap-x-10 gap-y-10 lg:grid-cols-2">
              {indicatorsByTheme(theme.key).map((indicator) => (
                <Indicator key={indicator.id} indicator={indicator} {...sourceOf(indicator)} />
              ))}
            </div>
            {theme.key === "economia" && (
              <p className="mt-6 text-[15px] text-muted">
                A cuánto se paga el aceite de oliva a la salida de la almazara, cada semana, en{" "}
                <Link to={OIL_PATH} className="sv-link font-semibold text-accent">
                  Precio del aceite en origen
                </Link>
                . Y cuántas líneas de internet son ya de fibra, en España y en tu provincia, en{" "}
                <Link to={BROADBAND_PATH} className="sv-link font-semibold text-accent">
                  Fibra, ADSL y cable
                </Link>
                .
              </p>
            )}
            {theme.key === "demografia" && (
              <p className="mt-6 text-[15px] text-muted">
                La población de tu municipio, año a año desde 1996, en{" "}
                <Link to={PADRON_PATH} className="sv-link font-semibold text-accent">
                  Cuánta gente vive en cada municipio
                </Link>
                . Y las defunciones de cada semana en tu comunidad, frente a las mismas fechas de otros años, en{" "}
                <Link to={DEATHS_PATH} className="sv-link font-semibold text-accent">
                  Defunciones por semana
                </Link>
                .
              </p>
            )}
            {theme.key === "vivienda" && (
              <p className="mt-6 text-[15px] text-muted">
                Cuántos euros vale el metro cuadrado en cada provincia, según las tasaciones, en{" "}
                <Link to={HOUSING_PATH} className="sv-link font-semibold text-accent">
                  Cuánto vale la vivienda
                </Link>
                .
              </p>
            )}
            {theme.key === "hipotecas" && (
              <p className="mt-6 text-[15px] text-muted">
                El Euríbor de cada mes y la media de cada año, en{" "}
                <Link to={EURIBOR_PATH} className="sv-link font-semibold text-accent">
                  Euríbor hoy
                </Link>
                .
              </p>
            )}
          </section>
        ))}
      </div>

      <p className="mt-12 border-t border-border pt-4 text-[15px] text-muted">
        También puedes ver cuántas hectáreas han ardido este año en España, frente a otros años, en{" "}
        <Link to={FIRES_PATH} className="sv-link font-semibold text-accent">
          Superficie quemada por incendios
        </Link>
        . Y cuántos delitos conoce la policía en cada provincia, con cómo leerlo, en{" "}
        <Link to={CRIME_PATH} className="sv-link font-semibold text-accent">
          Delitos conocidos por provincia
        </Link>
        .
      </p>

      <p className="mt-10 text-xs text-muted">
        Series de las API del INE y del Banco de España, que se comprueban cada día laborable. El
        último dato puede ser un avance y revisarse más adelante. Para compararlas con la media de la Unión Europea, mira{" "}
        <Link to="/europa" className="sv-link">
          España frente a la UE
        </Link>
        .
      </p>
    </div>
  );
}
