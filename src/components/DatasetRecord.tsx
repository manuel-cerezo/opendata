import { Link } from "react-router-dom";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Spinner, ErrorState, EmptyState } from "@/components/ui/States";
import { useDataset, usePublisherNames } from "@/lib/queries";
import { sectorLabel } from "@/constants/sectors";
import { formatDate, formatBytes } from "@/lib/format";

/**
 * The record of a dataset as datos.gob.es publishes it: description,
 * distributions and details. Its title is the h1 of the page, or an h3 when
 * the record goes under the h2 of the page's own content (see CipajPage).
 */
export function DatasetRecord({ id, heading: Heading = "h1" }: { id: string | undefined; heading?: "h1" | "h3" }) {
  const { data, isLoading, isError, error, refetch } = useDataset(id);
  const names = usePublisherNames(data?.publisherCode ? [data.publisherCode] : []);
  const publisherName = data?.publisherCode ? names.data?.[data.publisherCode] : undefined;
  const [Sub, Minor] = Heading === "h1" ? (["h2", "h3"] as const) : (["h4", "h5"] as const);

  return (
    <>
      {isLoading && <Spinner label="Cargando conjunto…" />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}
      {!isLoading && !isError && !data && (
        <EmptyState title="Conjunto no encontrado">
          No se encontró el conjunto solicitado. Puede haber sido retirado del catálogo.
        </EmptyState>
      )}

      {data && (
        <article>
          <header className="mb-6">
            <Heading className="text-3xl text-foreground md:text-4xl">{data.title}</Heading>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {data.sectors.map((s) => (
                <Badge key={s} tone="accent">{sectorLabel(s)}</Badge>
              ))}
            </div>
          </header>

          {data.description && (
            <p className="mb-8 whitespace-pre-line text-base leading-relaxed text-foreground/90">
              {data.description}
            </p>
          )}

          <div className="grid gap-5 md:grid-cols-3">
            <div className="md:col-span-2">
              <Sub className="mb-3 text-xl text-foreground">Distribuciones ({data.distributions.length})</Sub>
              {data.distributions.length === 0 ? (
                <EmptyState title="Sin distribuciones publicadas" />
              ) : (
                <div className="space-y-2">
                  {data.distributions.map((dist, i) => (
                    <Card key={i} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{dist.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {dist.format ?? "Formato desconocido"}
                          {dist.byteSize ? `, ${formatBytes(dist.byteSize)}` : ""}
                        </p>
                      </div>
                      {dist.accessURL && (
                        <a
                          href={dist.accessURL}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent hover:text-accent"
                        >
                          Acceder
                        </a>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>

            <aside>
              <Sub className="mb-3 text-xl text-foreground">Detalles</Sub>
              <Card className="space-y-3 text-sm">
                <Detail label="Alta" value={formatDate(data.issued)} />
                <Detail label="Última modificación" value={formatDate(data.modified)} />
                {data.publisherCode && (
                  <div className="flex justify-between gap-3">
                    <span className="text-muted">Organismo</span>
                    <Link
                      to={`/datasets?publisher=${data.publisherCode}`}
                      className="text-right font-medium text-accent underline-offset-2 hover:underline"
                      title={data.publisherCode}
                    >
                      {publisherName ?? data.publisherCode}
                    </Link>
                  </div>
                )}
                <Detail label="Formatos" value={data.formats.join(", ") || "—"} />
                <div className="border-t border-border pt-3">
                  <a
                    href={data.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-accent underline-offset-2 hover:underline"
                  >
                    Ver en datos.gob.es
                  </a>
                </div>
              </Card>

              {data.keywords.length > 0 && (
                <div className="mt-5">
                  <Minor className="mb-2 text-sm font-medium text-foreground">Etiquetas</Minor>
                  <div className="flex flex-wrap gap-1.5">
                    {data.keywords.slice(0, 12).map((k) => (
                      <Badge key={k}>{k}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </article>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium text-foreground">{value}</span>
    </div>
  );
}
