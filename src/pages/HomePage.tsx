import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const SECTIONS = [
  {
    to: "/embalses",
    title: "Embalses",
    text: "Cuánta agua hay en cada embalse y cada cuenca, semana a semana.",
  },
  {
    to: "/elecciones",
    title: "Elecciones",
    text: "Las fuentes oficiales de los resultados de las elecciones generales.",
  },
  {
    to: "/catalogo",
    title: "Catálogo",
    text: "El catálogo de datos.gob.es, los indicadores del INE y la comparativa con Europa.",
  },
];

export default function HomePage() {
  useDocumentMeta(
    "",
    "Datos abiertos de España: estado de los embalses, elecciones, indicadores del INE y el catálogo de datos.gob.es.",
  );

  return (
    <div>
      <PageHeader
        title="Datos abiertos de España, bien presentados"
        description="Datos públicos sacados de sus fuentes oficiales y puestos de forma que se entiendan."
      />
      <div className="border-b border-border">
        {SECTIONS.map((s) => (
          <Link key={s.to} to={s.to} className="group block border-t border-border py-6">
            <h2 className="text-3xl text-fg group-hover:text-accent">{s.title}</h2>
            <p className="mt-1 text-muted">{s.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
