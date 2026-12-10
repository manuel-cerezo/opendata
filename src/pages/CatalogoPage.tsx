import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { RESOURCES, type Resource } from "@/data/resources";

const CATEGORIES: Resource["category"][] = ["España", "Europa", "Internacional", "Herramientas"];

const FEATURES = [
  {
    to: "/datos-gob-es",
    title: "datos.gob.es",
    text: "Toda la analítica del catálogo en una página: sectores, formatos, organismos y evolución, con gráficos interactivos en Apache ECharts.",
  },
  {
    to: "/indicadores",
    title: "Indicadores",
    text: "Series temporales del INE: inflación, PIB, paro, población y precio de la vivienda.",
  },
  {
    to: "/europa",
    title: "Europa",
    text: "Comparativa España vs. UE-27 (paro, inflación, PIB) con datos de Eurostat.",
  },
  {
    to: "/datasets",
    title: "Conjuntos",
    text: "Busca por título y filtra por sector, formato u organismo. Miles de conjuntos de datos con paginación.",
  },
];

function ResourceCard({ resource }: { resource: Resource }) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noreferrer"
      className="group flex flex-col rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg text-fg group-hover:text-accent">{resource.name}</h3>
        <span className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden="true">→</span>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted">{resource.description}</p>
    </a>
  );
}

export default function CatalogoPage() {
  useDocumentMeta(
    "Catálogo",
    "Explora el catálogo de datos.gob.es, los indicadores del INE y las comparativas de Eurostat.",
  );

  return (
    <div>
      <PageHeader
        title="Catálogo"
        description="El catálogo de datos.gob.es, los indicadores del INE y la comparativa con Europa, en directo desde sus API."
      />

      <section className="mb-12">
        <div className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <Link key={f.to} to={f.to} className="group rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent">
              <h3 className="text-lg text-fg group-hover:text-accent">{f.title}</h3>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-2xl text-fg">Recursos útiles</h2>
        <p className="mt-1 text-sm text-muted">
          Portales de datos abiertos y herramientas para encontrar y trabajar con datos públicos.
        </p>

        <div className="mt-6 space-y-8">
          {CATEGORIES.map((category) => {
            const items = RESOURCES.filter((r) => r.category === category);
            if (items.length === 0) return null;
            return (
              <div key={category}>
                <div className="mb-3">
                  <Badge tone="accent">{category}</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {items.map((resource) => (
                    <ResourceCard key={resource.url} resource={resource} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
