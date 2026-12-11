import type { RainFigure, RainYear } from "@/lib/api/rainYear";
import { formatDate } from "@/lib/format";
import { useRainYear } from "@/lib/queries";
import { formatLitres, rainOfBasin, rainWhere, rainYearText, zoneOfBasin } from "@/lib/rainYear";

const LINK = "underline underline-offset-2 hover:text-accent";

interface RainSinceOctoberProps {
  /** Reservoir basin; the mainland when missing. */
  basin?: string;
}

/** Rain of the hydrological year so far, against the usual for these dates. */
export function RainSinceOctober({ basin }: RainSinceOctoberProps) {
  const { data } = useRainYear();
  // Not essential: without the file the page goes on as before.
  if (!data) return null;

  const zone = basin ? zoneOfBasin(basin) : null;
  const figure = basin ? rainOfBasin(data, basin) : data.peninsula;
  const text = rainYearText(data, figure, rainWhere(basin));
  if (!text || !figure) return null;

  return (
    <section className="mt-10">
      <h2 className="text-2xl text-fg">La lluvia desde octubre</h2>
      <p className="mb-4 mt-1 max-w-2xl text-muted">{text}</p>
      <Bars figure={figure} />
      <p className="mt-3 max-w-2xl text-xs leading-relaxed text-muted">
        {stationsText(data, figure, zone)} Son pluviómetros del{" "}
        <a
          href="https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html"
          target="_blank"
          rel="noreferrer"
          className={LINK}
        >
          boletín hidrológico del Ministerio para la Transición Ecológica
        </a>
        , con datos provisionales hasta el {formatDate(data.date)}. Lo normal es la media de las mismas semanas en los años
        anteriores, desde {data.since}.{" "}
        <a href="/data/lluvia-acumulada.json" download className={LINK}>
          Datos en JSON
        </a>
        .
      </p>
    </section>
  );
}

function stationsText(data: RainYear, figure: RainFigure, zone: string | null): string {
  if (!zone) return `Es la media de ${figure.stations} estaciones de la península.`;
  const names = data.stations
    .filter((s) => s.zone === zone && s.rain !== null && s.normal !== null)
    .map((s) => s.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names[0];
  return names.length > 1 ? `Es la media de ${list}.` : `Es la estación de ${list}.`;
}

/** This year against the usual, as two bars on the same scale. */
function Bars({ figure }: { figure: RainFigure }) {
  const rain = figure.rain ?? 0;
  const normal = figure.normal ?? 0;
  const top = Math.max(rain, normal, 1);
  const rows = [
    { label: "Este año", value: rain, bar: "bg-water" },
    { label: "Lo normal", value: normal, bar: "border border-dashed border-water-line bg-surface" },
  ];
  return (
    <dl className="grid max-w-2xl grid-cols-[5.5rem_1fr_4.5rem] items-center gap-x-3 gap-y-2">
      {rows.map((row) => (
        <div key={row.label} className="contents">
          <dt className="text-sm text-muted">{row.label}</dt>
          <dd className="h-4" aria-hidden="true">
            <span className={`block h-full ${row.bar}`} style={{ width: `${(row.value / top) * 100}%` }} />
          </dd>
          <dd className="text-right font-semibold tabular-nums">{formatLitres(row.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
