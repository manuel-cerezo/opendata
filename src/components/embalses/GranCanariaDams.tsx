import type { GranCanariaDams as Data } from "@/lib/api/presasGranCanaria";
import { damsPercent, formatDamVolume, monthText, yearBefore } from "@/lib/granCanaria";
import type { IslandZone } from "@/lib/islands";
import { useGranCanariaDams } from "@/lib/queries";

const LINK = "underline underline-offset-2 hover:text-accent";

/** The seven dams of the Consejo Insular de Aguas at the end of the last month; also in the prerendered HTML. */
export function GranCanariaDams({ zone }: { zone: IslandZone }) {
  const { data } = useGranCanariaDams();
  const percent = damsPercent(data, zone);
  if (!data || percent === null) return null;
  const water = data.reservoirs.reduce((sum, r) => sum + r.volume, 0);
  const capacity = data.reservoirs.reduce((sum, r) => sum + r.capacity, 0);
  const before = yearBefore(data);
  const count = data.reservoirs.length;

  return (
    <section className="mt-10 max-w-2xl">
      <h2 className="text-2xl text-foreground">Sus presas, mes a mes</h2>
      <p className="mt-1 text-[17px] leading-relaxed">
        A finales de {monthText(data.month)}, las {count} presas del Consejo Insular de Aguas guardaban{" "}
        {formatDamVolume(water)} de los {formatDamVolume(capacity)} hm³ que caben: estaban al{" "}
        <strong className="font-semibold tabular-nums">{Math.round(percent)} %</strong>.
        {before && ` Un año antes, al ${Math.round(before.percent)} %.`} Buena parte del agua que se bebe en la isla sale
        de desaladoras, así que este porcentaje no mide por sí solo si hay agua.
      </p>
      <dl className="mt-5 grid grid-cols-[max-content_minmax(0,1fr)_3.5rem] items-center gap-x-3 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_3.5rem]">
        {data.reservoirs.map((r) => {
          const fill = (r.volume / r.capacity) * 100;
          return (
            <div className="contents" key={r.name}>
              <dt className="text-sm text-foreground">
                {r.name}
                <span className="block whitespace-nowrap text-xs tabular-nums text-muted">
                  {formatDamVolume(r.volume)} de {formatDamVolume(r.capacity)} hm³
                </span>
              </dt>
              <dd aria-hidden="true" className="h-3 bg-border/40">
                <span className="block h-full bg-water" style={{ width: `${Math.min(100, fill)}%` }} />
              </dd>
              <dd className="text-right font-semibold tabular-nums">{Math.round(fill)} %</dd>
            </div>
          );
        })}
      </dl>
      <MonthBars data={data} />
      <p className="mt-3 text-sm text-muted">
        <Soria data={data} /> Estas cifras no cuentan en el total de España, que sale del boletín semanal del Ministerio.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente:{" "}
        <a href={data.url} target="_blank" rel="noreferrer" className={LINK}>
          Consejo Insular de Aguas de Gran Canaria
        </a>
        , nivel de cada presa a fin de {monthText(data.month)} según{" "}
        <a href={data.file} className={LINK}>
          su hoja de volúmenes
        </a>
        . La publica una vez al mes y la miramos cada pocos días.{" "}
        <a href="/data/presas-gran-canaria.json" download className={LINK}>
          Datos en JSON
        </a>
        .
      </p>
    </section>
  );
}

/** Soria is of another owner and the sheet gives it no water: it stays out of the percentage, and we say so. */
function Soria({ data }: { data: Data }) {
  const soria = data.soria;
  if (!soria) return null;
  const intro = "Soria, la mayor presa de la isla, no es del Consejo sino de la Comunidad de Aguas La Lumbre, en la que participa el Cabildo.";
  if (soria.volume === 0 && soria.zeroSince) {
    const since = `${soria.zeroSince === soria.firstMonth ? "al menos " : ""}${monthText(soria.zeroSince)}`;
    return (
      <>
        {intro} La hoja del Consejo la da a cero todos los meses desde {since}, sin decir si está vacía o si falta la
        lectura, así que no la contamos en el porcentaje.
      </>
    );
  }
  return (
    <>
      {intro} La hoja le da {formatDamVolume(soria.volume)} hm³ a fin de {monthText(data.month)}; no la contamos en el
      porcentaje.
    </>
  );
}

/** One bar a month, from the first month of the workbook; a gap where a dam had no reading. */
function MonthBars({ data }: { data: Data }) {
  const byMonth = new Map(data.months.map((m) => [m.month, m]));
  const first = data.months[0];
  const last = data.months.at(-1);
  if (!first || !last || data.months.length < 3) return null;
  const months: string[] = [];
  let [year, month] = first.month.split("-").map(Number);
  for (let key = first.month; key <= last.month; key = `${year}-${String(month).padStart(2, "0")}`) {
    months.push(key);
    month = month === 12 ? 1 : month + 1;
    if (month === 1) year++;
  }
  const label = `El agua de las presas del Consejo a fin de cada mes, de ${monthText(first.month)} (${Math.round(first.percent)} %) a ${monthText(last.month)} (${Math.round(last.percent)} %).`;
  return (
    <figure className="mt-6">
      <figcaption className="text-sm text-foreground">Llenado a fin de cada mes</figcaption>
      <div role="img" aria-label={label} className="mt-2 flex h-24 items-end gap-px border-b border-border">
        {months.map((key) => {
          const value = byMonth.get(key);
          return (
            <span
              key={key}
              title={value ? `${monthText(key)}: ${Math.round(value.percent)} %` : `${monthText(key)}: sin dato`}
              className="block min-w-0 flex-1 bg-water"
              style={{ height: `${value ? Math.max(1, value.percent) : 0}%` }}
            />
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-1 flex text-xs tabular-nums text-muted">
        {months.map((key) => (
          <span key={key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
            {key.endsWith("-01") ? key.slice(0, 4) : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
