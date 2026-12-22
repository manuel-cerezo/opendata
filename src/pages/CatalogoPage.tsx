import { Link, useNavigate } from "react-router-dom";
import { Loading, SKELETON_WIDTHS, SkeletonLine } from "@/components/ui/Skeleton";
import { PageHeader } from "@/components/ui/PageHeader";
import { SECTORS } from "@/constants/sectors";
import { RESOURCES, type Resource } from "@/data/resources";
import { useDatasets, usePublisherNames } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const CATEGORIES: Resource["category"][] = ["España", "Europa", "Internacional", "Herramientas"];

const CURRENT_YEAR = new Date().getFullYear();

export default function CatalogoPage() {
  useDocumentMeta(
    "Catálogo de datos abiertos de España",
    "Busca entre los conjuntos de datos públicos de datos.gob.es y encuentra otros portales de datos abiertos.",
  );
  const navigate = useNavigate();

  function search(form: FormData) {
    const query = String(form.get("q")).trim();
    navigate(query ? `/datasets?q=${encodeURIComponent(query)}` : "/datasets");
  }

  return (
    <div>
      <PageHeader title="Catálogo" description="Unos 90.000 conjuntos de datos públicos, en directo desde datos.gob.es." />

      <form action={search} className="flex gap-2" role="search">
        <input
          type="search"
          name="q"
          placeholder="Busca un conjunto de datos"
          aria-label="Busca un conjunto de datos"
          className="sv-input min-h-11 min-w-0 flex-1"
        />
        <button type="submit" className="sv-btn sv-btn--lg">
          Buscar
        </button>
      </form>

      <ul className="mt-4 flex flex-wrap gap-1.5">
        {SECTORS.map((sector) => (
          <li key={sector.key}>
            <Link
              to={`/datasets?sector=${sector.key}`}
              className="block border border-land-line px-2.5 py-1 text-sm hover:border-accent hover:text-accent"
            >
              {sector.label}
            </Link>
          </li>
        ))}
      </ul>

      <section className="mt-12">
        <h2 className="text-2xl text-foreground">Lo último</h2>
        <Latest />
      </section>

      <section className="mt-12">
        <h2 className="text-2xl text-foreground">Pregunta a un asistente de IA</h2>
        <p className="mt-3 max-w-2xl leading-relaxed">
          Claude, ChatGPT y otros asistentes pueden consultar los datos de esta web.{" "}
          <Link to="/mcp" className="underline underline-offset-2 hover:text-accent">Cómo conectarlos</Link>
        </p>
      </section>

      <section className="mt-12">
        <h2 className="text-2xl text-foreground">Otros portales</h2>
        <div className="mt-4 gap-x-12 sm:columns-2">
          {CATEGORIES.map((category) => (
            <div key={category} className="mb-8 break-inside-avoid">
              <h3 className="border-b border-foreground pb-1.5 text-xl text-foreground">{category}</h3>
              {RESOURCES.filter((r) => r.category === category).map((resource) => (
                <a
                  key={resource.url}
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group block border-b border-border py-2.5 leading-snug"
                >
                  <span className="font-medium underline-offset-4 group-hover:text-accent group-hover:underline">
                    {resource.name}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{resource.description}</span>
                </a>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Latest() {
  const { data, isError } = useDatasets({ pageSize: 10, sort: "-issued" });
  // Some datasets are dated in the future by mistake.
  const items = (data?.items ?? []).filter((d) => d.year === null || d.year <= CURRENT_YEAR).slice(0, 6);
  const names = usePublisherNames(items.map((d) => d.publisherCode).filter((code) => code !== null));

  if (isError) return <p className="mt-3 text-muted">Ahora mismo datos.gob.es no responde.</p>;
  if (!data) return <LatestSkeleton />;
  return (
    <ul className="mt-3 border-t border-foreground">
      {items.map((d) => (
        <li key={d.id} className="border-b border-border">
          <Link to={`/datasets/${d.id}`} className={ROW}>
            <span className="font-medium">{d.title}</span>
            {d.publisherCode && (
              <span className="text-sm text-muted sm:text-right">
                {names.data?.[d.publisherCode] ??
                  (names.isPending ? <SkeletonLine width="9rem" className="sm:justify-end" /> : null)}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const ROW = "grid gap-x-6 py-2.5 leading-snug hover:text-accent sm:grid-cols-[1fr_15rem]";

/** Six rows like the ones on their way: on phones a long title takes two lines. */
function LatestSkeleton() {
  return (
    <Loading label="Buscando lo último…">
      <ul className="mt-3 border-t border-foreground">
        {SKELETON_WIDTHS.map((width, i) => (
          <li key={i} className="border-b border-border">
            <div className={ROW}>
              <span className="font-medium">
                <SkeletonLine width={width} />
                {i === 0 && <SkeletonLine width="45%" className="sm:hidden" />}
              </span>
              <span className="text-sm">
                <SkeletonLine width="9rem" className="sm:justify-end" />
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  );
}
