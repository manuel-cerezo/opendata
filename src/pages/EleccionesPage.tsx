import { PageHeader } from "@/components/ui/PageHeader";
import { GazetteerEntry } from "@/components/ui/GazetteerEntry";
import { ELECTION_SOURCES } from "@/data/elections";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function EleccionesPage() {
  useDocumentMeta(
    "Resultados oficiales de las elecciones generales",
    "Dónde están los resultados oficiales de las elecciones generales en España, de 1996 a 2026: Infoelectoral, Junta Electoral Central, BOE, INE e IGN.",
  );

  return (
    <div>
      <PageHeader
        title="Elecciones"
        description="Las fuentes oficiales de los resultados de las elecciones generales, de 1996 a 2026."
      >
        <a
          href="https://elecciones.manuelcerezo.com/"
          className="sv-btn"
        >
          Ver los resultados
        </a>
      </PageHeader>

      <div className="gap-x-12 sm:columns-2">
        {ELECTION_SOURCES.map((group) => (
          <section key={group.title} className="mb-9 break-inside-avoid">
            <h2 className="border-b border-foreground pb-1.5 text-2xl text-foreground">{group.title}</h2>
            <ul className="mt-2">
              {group.links.map((link) => (
                <GazetteerEntry key={link.url} link={link} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
