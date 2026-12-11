import { formatDate } from "@/lib/format";

const LINK = "underline underline-offset-2 hover:text-accent";

/** Official access to the weekly PDF: a calendar to pick the week (no stable URL per PDF). */
const BULLETIN_PDF = "https://sede.miteco.gob.es/BoleHWeb/";
/** Official download of every reservoir since 1988, linked from the bulletin page. */
const MINISTRY_DOWNLOAD =
  "https://www.miteco.gob.es/content/dam/miteco/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico/Historico-de-embalses/BD-Embalses.zip";

/** Attribution required by the reuse conditions of the MITECO, with links to the data. */
export function Source({ date }: { date: string }) {
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Origen de los datos:{" "}
        <a
          href="https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html"
          target="_blank"
          rel="noreferrer"
          className={LINK}
        >
          Ministerio para la Transición Ecológica y el Reto Demográfico
        </a>
        . Última actualización: {formatDate(date)}. Son datos provisionales del boletín hidrológico
        semanal, que cubre los embalses peninsulares de más de 5 hm³.
      </p>
      <p>
        Del Ministerio:{" "}
        <a href={BULLETIN_PDF} target="_blank" rel="noreferrer" className={LINK}>
          boletín de cada semana en PDF
        </a>{" "}
        y{" "}
        <a href={MINISTRY_DOWNLOAD} className={LINK}>
          todos los embalses desde 1988
        </a>{" "}
        (ZIP, 10 MB). Nuestros datos: último boletín{" "}
        <span className="whitespace-nowrap">
          (
          <a href="/data/embalses.csv" download className={LINK}>
            CSV
          </a>{" "}
          ·{" "}
          <a href="/data/embalses.json" download className={LINK}>
            JSON
          </a>
          )
        </span>{" "}
        y serie semanal desde 1988{" "}
        <span className="whitespace-nowrap">
          (
          <a href="/data/embalses-historico.csv" download className={LINK}>
            CSV
          </a>{" "}
          ·{" "}
          <a href="/data/embalses-historico.json" download className={LINK}>
            JSON
          </a>
          ).
        </span>
      </p>
    </div>
  );
}
