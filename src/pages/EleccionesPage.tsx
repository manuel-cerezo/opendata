import { PageHeader } from "@/components/ui/PageHeader";
import { ELECTION_SOURCES, type SourceLink } from "@/data/elections";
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
          className="inline-block bg-accent px-4 py-2 font-medium text-light transition-opacity hover:opacity-90 dark:text-dark"
        >
          Ver los resultados
        </a>
      </PageHeader>

      <div className="gap-x-12 sm:columns-2">
        {ELECTION_SOURCES.map((group) => (
          <section key={group.title} className="mb-9 break-inside-avoid">
            <h2 className="border-b border-fg pb-1.5 text-2xl text-fg">{group.title}</h2>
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

/** A line of the index at the end of an atlas: the name, dots and where to find it. */
function GazetteerEntry({ link }: { link: SourceLink }) {
  return (
    <li className="py-1">
      <a href={link.url} target="_blank" rel="noreferrer" className="group flex items-baseline gap-1.5 hover:text-accent">
        <span className="font-medium underline-offset-4 group-hover:underline">{link.name}</span>
        <span className="min-w-4 flex-1 -translate-y-1 border-b-2 border-dotted border-land-line" aria-hidden="true" />
        <span className="text-sm text-muted">{new URL(link.url).hostname.replace(/^www\./, "")}</span>
      </a>
      {link.description && <p className="text-sm leading-snug text-muted">{link.description}</p>}
    </li>
  );
}
