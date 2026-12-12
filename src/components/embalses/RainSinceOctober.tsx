import type { RainFigure } from "@/lib/api/rainYear";
import { formatDate } from "@/lib/format";
import type { IslandZone } from "@/lib/islands";
import { useRainYear } from "@/lib/queries";
import {
  formatLitres,
  normalYearsText,
  rainOfZone,
  rainWhere,
  rainWhereIsland,
  rainYearText,
  stationsOfZone,
  stationsText,
  zoneOfBasin,
  zoneOfIsland,
} from "@/lib/rainYear";

const LINK = "underline underline-offset-2 hover:text-accent";

interface RainSinceOctoberProps {
  /** Reservoir basin; the mainland when missing. */
  basin?: string;
  /** Or an island, Ceuta or Melilla, apart from the mainland. */
  island?: IslandZone;
}

/** Rain of the hydrological year so far, against the usual for these dates. */
export function RainSinceOctober({ basin, island }: RainSinceOctoberProps) {
  const { data } = useRainYear();
  // Not essential: without the file the page goes on as before.
  if (!data) return null;

  const zone = island ? zoneOfIsland(island) : basin ? zoneOfBasin(basin) : null;
  const figure = zone ? rainOfZone(data, zone) : data.peninsula;
  const where = island ? rainWhereIsland(island) : rainWhere(basin);
  // Without enough gauges or years there is no figure, and no section.
  const text = rainYearText(data, figure, where);
  if (!text || !figure) return null;
  const stations = island && zone ? stationsOfZone(data, zone) : [];

  return (
    <section className="mt-10">
      <h2 className="text-2xl text-fg">La lluvia desde octubre</h2>
      <p className="mb-4 mt-1 max-w-2xl text-muted">{text}</p>
      <Bars figure={figure} />
      <p className="mt-3 max-w-2xl text-xs leading-relaxed text-muted">
        {zone ? stationsText(data, zone, island) : `Es la media de ${figure.stations} estaciones de la península.`} Los datos son de los pluviómetros del{" "}
        <a
          href="https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html"
          target="_blank"
          rel="noreferrer"
          className={LINK}
        >
          boletín hidrológico del Ministerio para la Transición Ecológica
        </a>
        , con datos provisionales hasta el {formatDate(data.date)}. Lo normal es la media de las mismas semanas{" "}
        {normalYearsText(data, stations)}.{" "}
        <a href="/data/lluvia-acumulada.json" download className={LINK}>
          Datos en JSON
        </a>
        .
      </p>
    </section>
  );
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
