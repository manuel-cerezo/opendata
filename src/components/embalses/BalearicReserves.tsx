import { useBalearicReserves } from "@/lib/queries";

const LINK = "underline underline-offset-2 hover:text-accent";
const monthName = (month: string) => new Date(`${month}-01T12:00:00Z`).toLocaleDateString("es-ES", {
  month: "long", year: "numeric", timeZone: "UTC",
});

/** Monthly snapshot, also seeded in the prerendered HTML. */
export function BalearicReserves() {
  const { data } = useBalearicReserves();
  if (!data) return null;
  const { reserves, drought } = data;
  return (
    <section className="mt-10 max-w-2xl">
      <h2 className="text-2xl text-foreground">Las reservas de Baleares por isla</h2>
      <p className="mt-1 text-muted">
        En {monthName(reserves.month)}, las reservas hídricas del conjunto de Baleares están al {Math.round(reserves.total)} %.
        Son sobre todo aguas subterráneas: este porcentaje no mide el llenado de sus embalses.
      </p>
      <dl className="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_3.5rem] items-center gap-x-3 gap-y-3">
        {reserves.islands.map((island) => (
          <div className="contents" key={island.name}>
            <dt className="text-sm text-foreground">{island.name}</dt>
            <dd aria-hidden="true" className="h-3 bg-border/40">
              <span className="block h-full bg-water" style={{ width: `${island.reserves}%` }} />
            </dd>
            <dd className="text-right font-semibold tabular-nums">{Math.round(island.reserves)} %</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">
        Son las medias ponderadas que publica el Govern. Formentera no tiene una cifra propia en esta hoja.
        Estas reservas quedan fuera del total peninsular del boletín.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente: <a href={reserves.url} className={LINK}>{data.source}</a>. Datos de {monthName(reserves.month)}.{" "}
        <a href="/data/baleares.json" download className={LINK}>Datos en JSON</a>. Los datos derivados se publican también con{" "}
        <a href={data.licenseUrl} className={LINK}>licencia CC BY-SA</a>.
      </p>
      <h3 className="mt-6 text-xl text-foreground">El índice de sequía</h3>
      <p className="mt-1 text-muted">
        El índice de sequía hidrológica del conjunto de Baleares es de{" "}
        <strong className="font-semibold tabular-nums text-foreground">{drought.index.toLocaleString("es-ES", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}</strong>{" "}
        en {monthName(drought.month)}, en una escala de 0 a 1. Cuanto más bajo, mayor es la sequía.
        El índice y el escenario de sequía de cada zona son medidas distintas.
      </p>
      {reserves.month !== drought.month && (
        <p className="mt-2 text-sm text-muted">El índice y las reservas corresponden a meses distintos; cada cifra conserva la fecha de su fuente.</p>
      )}
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente: <a href={drought.url} className={LINK}>{data.source}</a>. Datos de {monthName(drought.month)}.
        Los datos derivados se publican también con <a href={data.licenseUrl} className={LINK}>licencia CC BY-SA</a>.
      </p>
    </section>
  );
}
