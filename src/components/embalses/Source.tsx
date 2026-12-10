import { formatDate } from "@/lib/format";

/** Attribution required by the reuse conditions of the MITECO. */
export function Source({ date }: { date: string }) {
  return (
    <p className="mt-10 max-w-2xl text-xs leading-relaxed text-muted">
      Origen de los datos:{" "}
      <a
        href="https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html"
        target="_blank"
        rel="noreferrer"
        className="underline underline-offset-2 hover:text-accent"
      >
        Ministerio para la Transición Ecológica y el Reto Demográfico
      </a>
      . Última actualización: {formatDate(date)}. Son datos provisionales del boletín hidrológico
      semanal, que cubre los embalses peninsulares de más de 5 hm³.
    </p>
  );
}
