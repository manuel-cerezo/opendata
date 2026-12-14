import { Suspense, useState, type ReactNode } from "react";
import { lazyChart } from "@/lib/lazyChart";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/States";
import { Loading, SKELETON_WIDTHS, SkeletonBox, SkeletonCard, SkeletonChart, SkeletonLine, SkeletonPill } from "@/components/ui/Skeleton";
import { DatasetCard } from "@/components/DatasetCard";
import { useCatalogStats, useDatasets, usePublisherNames } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { sectorColor } from "@/constants/sectors";
import { formatNumber } from "@/lib/format";
import type { CatalogStats } from "@/lib/api/aggregations";

// Charts share a single lazy chunk (CatalogCharts) regardless of how many we import.
const SectorDonut = lazyChart(() =>
  import("@/components/charts/CatalogCharts").then((m) => ({ default: m.SectorDonut })),
);
const FormatBars = lazyChart(() =>
  import("@/components/charts/CatalogCharts").then((m) => ({ default: m.FormatBars })),
);
const PublisherBars = lazyChart(() =>
  import("@/components/charts/CatalogCharts").then((m) => ({ default: m.PublisherBars })),
);
const YearLine = lazyChart(() =>
  import("@/components/charts/CatalogCharts").then((m) => ({ default: m.YearLine })),
);

const ANCHORS = [
  { id: "resumen", label: "Resumen" },
  { id: "sectores", label: "Sectores" },
  { id: "formatos", label: "Formatos" },
  { id: "organismos", label: "Organismos" },
  { id: "evolucion", label: "Evolución" },
  { id: "recientes", label: "Recientes" },
];

/** Without a value yet, a placeholder as tall as the figure. */
function Stat({ label, value }: { label: string; value?: string }) {
  return (
    <Card className="text-center">
      {value ? (
        <p className="font-heading text-3xl text-accent md:text-4xl">{value}</p>
      ) : (
        <SkeletonLine width="55%" className="justify-center font-heading text-3xl md:text-4xl" />
      )}
      <p className="mt-1 text-sm text-muted">{label}</p>
    </Card>
  );
}

function Section({ id, children }: { id: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      {children}
    </section>
  );
}

const CURRENT_YEAR = new Date().getFullYear();
/** Newest datasets shown at the end. */
const RECENT = 6;
/** Datasets in the sample (useCatalogStats: 10 pages of 50). */
const SAMPLE = 500;
/** As PublisherBars draws it. */
const PUBLISHER_CHART_HEIGHT = 420;

export default function DataGobPage() {
  useDocumentMeta(
    "datos.gob.es, en gráficos",
    "Panorámica del catálogo de datos.gob.es: sectores, formatos, organismos publicadores y evolución, con gráficos interactivos.",
  );
  const { data: stats, isError, error, refetch } = useCatalogStats();
  const names = usePublisherNames(stats?.byPublisher.map((p) => p.key) ?? []);

  // Newest datasets (a few extra are fetched so future-dated outliers can be
  // dropped before showing six).
  const recentQuery = useDatasets({ pageSize: 10, sort: "-issued" });
  const recent = (recentQuery.data?.items ?? [])
    .filter((d) => d.year == null || d.year <= CURRENT_YEAR)
    .slice(0, RECENT);
  const recentNames = usePublisherNames(
    recent.map((d) => d.publisherCode).filter((c): c is string => !!c),
  );

  return (
    <div>
      <PageHeader
        title="datos.gob.es"
        description="Panorámica del catálogo del portal de datos abiertos del Gobierno de España (iniciativa Aporta). Todos los datos de esta página se obtienen en directo de su API pública."
      >
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="https://datos.gob.es/es/"
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-accent underline-offset-2 hover:underline"
          >
            Ir al portal oficial
          </a>
        </div>
      </PageHeader>

      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}

      {!isError && (
        // Until the sample arrives, every block keeps its place with a placeholder.
        <div aria-busy={!stats}>
          {!stats && (
            <span role="status" className="sr-only">
              Analizando el catálogo…
            </span>
          )}
          {/* In-page navigation */}
          <nav
            aria-label="Secciones de la página"
            className="sticky top-0 z-10 -mx-5 mb-8 flex gap-1 overflow-x-auto border-b border-border bg-bg/90 px-5 py-2 backdrop-blur md:-mx-10 md:px-10"
          >
            {ANCHORS.map((a) => (
              <a
                key={a.id}
                href={`#${a.id}`}
                className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-surface hover:text-accent"
              >
                {a.label}
              </a>
            ))}
          </nav>

          <div className="space-y-12">
            <Section id="resumen">
              <h2 className="mb-4 text-2xl text-fg">Resumen</h2>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Stat label="Conjuntos en la muestra" value={stats && formatNumber(stats.sampleSize)} />
                <Stat label="Distribuciones" value={stats && formatNumber(stats.totalDistributions)} />
                <Stat label="Organismos distintos" value={stats && formatNumber(stats.uniquePublishers)} />
                <Stat label="Formatos distintos" value={stats && formatNumber(stats.uniqueFormats)} />
              </div>
            </Section>

            <Section id="sectores">
              <h2 className="mb-4 text-2xl text-fg">Por sector temático</h2>
              <div className="space-y-5">
                {/* Phones have no room for its legend, and the list below says the same. */}
                <Card className="hidden sm:block">
                  <CardHeader
                    title="Reparto por sector"
                    subtitle="Clasificación NTI de los conjuntos de la muestra"
                  />
                  {stats ? (
                    <Suspense fallback={<SkeletonChart />}>
                      <SectorDonut data={stats.bySector} />
                    </Suspense>
                  ) : (
                    <SkeletonChart />
                  )}
                </Card>
                {stats ? <SectorGrid stats={stats} /> : <SectorGridSkeleton />}
              </div>
            </Section>

            <Section id="formatos">
              <h2 className="mb-4 text-2xl text-fg">Por formato</h2>
              <Card>
                <CardHeader
                  title="Formatos de distribución"
                  subtitle="Formatos más frecuentes en la muestra"
                />
                {stats ? (
                  <Suspense fallback={<SkeletonChart />}>
                    <FormatBars data={stats.byFormat} />
                  </Suspense>
                ) : (
                  <SkeletonChart />
                )}
              </Card>
            </Section>

            <Section id="organismos">
              <h2 className="mb-4 text-2xl text-fg">Organismos publicadores</h2>
              <div className="space-y-5">
                <Card>
                  <CardHeader
                    title="Quién publica más"
                    subtitle="Organismos con más conjuntos en la muestra"
                  />
                  {stats ? (
                    <Suspense fallback={<SkeletonChart height={PUBLISHER_CHART_HEIGHT} />}>
                      <PublisherBars data={namedPublishers(stats, names.data)} />
                    </Suspense>
                  ) : (
                    <SkeletonChart height={PUBLISHER_CHART_HEIGHT} />
                  )}
                </Card>
                {stats ? (
                  <PublisherRanking stats={stats} names={names.data} loading={names.isPending} />
                ) : (
                  <PublisherRankingSkeleton />
                )}
              </div>
            </Section>

            <Section id="evolucion">
              <h2 className="mb-4 text-2xl text-fg">Evolución temporal</h2>
              <Card>
                <CardHeader
                  title="Publicación por año"
                  subtitle="Año de alta de los conjuntos de la muestra"
                />
                {stats ? (
                  <Suspense fallback={<SkeletonChart />}>
                    <YearLine data={stats.byYear} />
                  </Suspense>
                ) : (
                  <SkeletonChart />
                )}
              </Card>
            </Section>

            <Section id="recientes">
              <div className="mb-4 flex items-end justify-between gap-3">
                <h2 className="text-2xl text-fg">Conjuntos recientes</h2>
                <Link
                  to="/datasets"
                  className="shrink-0 text-sm font-medium text-accent underline-offset-2 hover:underline"
                >
                  Ver todos
                </Link>
              </div>
              {!recentQuery.data && !recentQuery.isError ? (
                <Loading label="Cargando conjuntos recientes…" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {Array.from({ length: RECENT }, (_, i) => (
                    <SkeletonCard key={i} index={i} />
                  ))}
                </Loading>
              ) : recent.length === 0 ? (
                <p className="text-sm text-muted">No se pudieron cargar los conjuntos recientes.</p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {recent.map((dataset) => (
                    <DatasetCard
                      key={dataset.id}
                      dataset={dataset}
                      publisherName={
                        dataset.publisherCode ? recentNames.data?.[dataset.publisherCode] : undefined
                      }
                    />
                  ))}
                </div>
              )}
            </Section>
          </div>

          {/* While loading, the same note keeps its room without showing a made-up figure. */}
          <p className={`mt-10 text-xs text-muted ${stats ? "" : "invisible"}`}>
            Las cifras se calculan sobre una muestra de {formatNumber(stats?.sampleSize ?? SAMPLE)} conjuntos
            obtenida en directo desde la API de datos.gob.es; reflejan tendencias, no el total exacto
            del catálogo. Los nombres de los organismos se resuelven vía el endpoint SPARQL de
            datos.gob.es.
          </p>
        </div>
      )}
    </div>
  );
}

/** Replace publisher codes with resolved names for the chart labels. */
function namedPublishers(stats: CatalogStats, names?: Record<string, string>) {
  if (!names) return stats.byPublisher;
  return stats.byPublisher.map((p) => ({ ...p, label: names[p.key] ?? p.label }));
}

const SECTOR_PREVIEW = 10;

/** Lower-cased and accent-stripped, for accent-insensitive search. */
function normalizeText(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function SectorGrid({ stats }: { stats: CatalogStats }) {
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");
  const all = stats.bySector; // already sorted by count descending
  const max = Math.max(1, ...all.map((c) => c.value));

  const q = normalizeText(query.trim());
  const searching = q.length > 0;
  const filtered = searching ? all.filter((s) => normalizeText(s.label).includes(q)) : all;
  const visible = searching ? filtered : showAll ? all : all.slice(0, SECTOR_PREVIEW);
  const hidden = all.length - SECTOR_PREVIEW;

  return (
    <div>
      <div className="relative mb-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar sector…"
          aria-label="Buscar sector temático"
          className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-fg outline-none transition-colors placeholder:text-muted focus:border-accent"
        />
      </div>

      {searching && filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
          Ningún sector coincide con «{query.trim()}».
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visible.map((sector) => (
          <Link
            key={sector.key}
            to={`/datasets?sector=${sector.key}`}
            className="group rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-medium text-fg">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: sectorColor(sector.key) }}
                />
                {sector.label}
              </span>
              <span className="text-sm text-muted">{formatNumber(sector.value)}</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(sector.value / max) * 100}%`,
                  backgroundColor: sectorColor(sector.key),
                }}
              />
            </div>
          </Link>
          ))}
        </div>
      )}

      {!searching && hidden > 0 && (
        <button
          onClick={() => setShowAll((s) => !s)}
          className="mt-4 w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent"
        >
          {showAll ? "Mostrar menos" : `Mostrar más (${hidden})`}
        </button>
      )}
    </div>
  );
}

function PublisherRanking({
  stats,
  names,
  loading,
}: {
  stats: CatalogStats;
  names?: Record<string, string>;
  loading: boolean;
}) {
  return (
    <div className="space-y-2">
      {stats.byPublisher.map((pub, i) => {
        const name = names?.[pub.key];
        return (
          <Link
            key={pub.key}
            to={`/datasets?publisher=${pub.key}`}
            className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 hover:border-accent"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="font-heading text-lg text-muted transition-colors group-hover:text-accent">
                {i + 1}
              </span>
              <span className="min-w-0">
                {/* The code stays below the name, and below its placeholder too. */}
                {name || loading ? (
                  <>
                    <span className="block truncate text-sm font-medium text-fg group-hover:text-accent">
                      {name ?? <SkeletonLine width={SKELETON_WIDTHS[i % SKELETON_WIDTHS.length]} className="w-48 max-w-full" />}
                    </span>
                    <span className="block text-xs text-muted">{pub.key}</span>
                  </>
                ) : (
                  <span className="block truncate text-sm font-medium text-fg group-hover:text-accent">{pub.key}</span>
                )}
              </span>
            </span>
            <span className="shrink-0 text-sm text-muted">
              {formatNumber(pub.value)} conjuntos
            </span>
          </Link>
        );
      })}
    </div>
  );
}

/** The search box, ten sectors and the button to see more, with their final size. */
function SectorGridSkeleton() {
  return (
    <div>
      <div className="mb-3">
        <input
          type="search"
          disabled
          aria-hidden="true"
          tabIndex={-1}
          placeholder="Buscar sector…"
          className="w-full rounded-lg border border-border bg-surface px-4 py-2 text-sm text-fg placeholder:text-muted"
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {Array.from({ length: SECTOR_PREVIEW }, (_, i) => (
          <div key={i} className="rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2 text-sm">
              <SkeletonLine width={SKELETON_WIDTHS[i % SKELETON_WIDTHS.length]} className="w-1/2" />
              <SkeletonLine width="2.5rem" />
            </div>
            <SkeletonBox className="mt-2 h-1.5 w-full rounded-full" style={{ width: `${100 - i * 8}%` }} />
          </div>
        ))}
      </div>
      <SkeletonPill className="mt-4 block w-full border border-transparent px-4 py-2 text-sm font-medium">
        Mostrar más
      </SkeletonPill>
    </div>
  );
}

/** Twelve rows like the ranking: position, name, code and count. */
function PublisherRankingSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <span className="font-heading text-lg text-muted">{i + 1}</span>
            <span className="min-w-0 flex-1">
              <SkeletonLine width={SKELETON_WIDTHS[i % SKELETON_WIDTHS.length]} className="w-60 max-w-full text-sm" />
              <SkeletonLine width="5rem" className="text-xs" />
            </span>
          </span>
          <SkeletonLine width="6rem" className="shrink-0 text-sm" />
        </div>
      ))}
    </div>
  );
}
