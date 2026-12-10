import { PageHeader } from "@/components/ui/PageHeader";
import { ELECTION_SOURCES } from "@/data/elections";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function EleccionesPage() {
  useDocumentMeta(
    "Elecciones",
    "De dónde salen los datos de las elecciones generales en España: Infoelectoral, Junta Electoral Central, BOE, INE e IGN.",
  );

  return (
    <div>
      <PageHeader
        title="Elecciones"
        description="Las fuentes oficiales de los resultados de las elecciones generales, de 1996 a 2026."
      >
        <a
          href="https://elecciones.manuelcerezo.com/"
          className="inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-light transition-opacity hover:opacity-90 dark:text-dark"
        >
          Ver los resultados
        </a>
      </PageHeader>

      <div className="space-y-10">
        {ELECTION_SOURCES.map((group) => (
          <section key={group.title}>
            <h2 className="text-2xl text-fg">{group.title}</h2>
            <ul className="mt-3 grid gap-x-10 sm:grid-cols-2">
              {group.links.map((link) => (
                <li key={link.url} className="border-t border-border py-3 text-sm">
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-fg underline decoration-border underline-offset-4 hover:text-accent hover:decoration-accent"
                  >
                    {link.name}
                  </a>
                  {link.description && <p className="mt-1 text-muted">{link.description}</p>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
