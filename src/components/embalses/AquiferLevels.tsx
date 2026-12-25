import { depthExample, formatChange, formatLevel, levelChange, levelNotes, levelSummary } from "@/lib/aquiferLevels";
import { formatDate } from "@/lib/format";
import type { IslandZone } from "@/lib/islands";
import { useCanaryWater } from "@/lib/queries";

/** Where each point is, as the report and the water plan of the island say. */
const PLACES: Record<string, string> = {
  tenerife:
    "Rodeo de la Paja y La Cañada están en las medianías y la costa del norte y el nordeste; Montaña Majúa y El Portillo, en Las Cañadas del Teide.",
};

/** Why there are no more points, from the notes of the report. */
const SCOPE: Record<string, string> = {
  tenerife:
    "Están en dos de las cuatro masas de agua subterránea de la isla. En las otras dos, que son costeras, el Consejo Insular de Aguas no usa el nivel porque sus cambios no indican cómo está el acuífero.",
};

/** The level of the groundwater in the few measured points of an island (OD-44); also in the prerendered HTML. */
export function AquiferLevels({ zone }: { zone: IslandZone }) {
  const { data } = useCanaryWater(zone.group === "canarias");
  const points = data?.levels[zone.slug];
  if (!data || !points) return null;
  const { years } = data;

  return (
    <section id="nivel-del-agua-subterranea" className="mt-10 max-w-2xl">
      <h2 className="text-2xl text-foreground">Nivel del agua subterránea en {points.length} puntos</h2>
      <p className="mt-1 text-[17px] leading-relaxed">
        El nivel es la altura a la que está el agua dentro de un pozo o un sondeo, en metros sobre el nivel del mar. Que un
        punto tenga el nivel más alto que otro no quiere decir que tenga más agua: suele estar en un terreno más alto.{" "}
        {depthExample(points)}
      </p>
      <p className="mt-3 text-[17px] leading-relaxed">
        {levelSummary(points, years)} Son puntos sueltos: no dicen cómo está el agua subterránea de toda la isla.
      </p>

      {/* Savia's table (sv-table), flush with the text; less room between columns and names in two lines, to fit in a phone. */}
      <table className="sv-table mt-5">
        <caption className="sv-table__caption">
          Nivel del agua en cada punto y año hidrológico, en metros sobre el nivel del mar
        </caption>
        <thead>
          <tr>
            <th scope="col" className="px-0">Año</th>
            {points.map((p) => (
              <th key={p.code} scope="col" className="sv-table__num pr-0 pl-2 align-bottom whitespace-normal">{p.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {years
            .map((year, i) => (
              <tr key={year}>
                <th scope="row" className="px-0 font-medium whitespace-nowrap">{year}</th>
                {points.map((p) => (
                  <Cell key={p.code} text={p.values[i] === null ? null : formatLevel(p.values[i])} />
                ))}
              </tr>
            ))
            .reverse()}
          <tr>
            <th scope="row" className="px-0 font-medium">Cambio en {years.length - 1} años</th>
            {points.map((p) => {
              const change = levelChange(p);
              return <Cell key={p.code} text={change === null ? null : formatChange(change)} strong />;
            })}
          </tr>
        </tbody>
      </table>

      <p className="mt-3 text-sm text-muted">
        {[PLACES[zone.slug], SCOPE[zone.slug], ...levelNotes(points, data)].filter(Boolean).join(" ")} El informe da un nivel
        por año, sin decir de qué día es, y cinco años son pocos para saber si es alto o bajo.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente: {data.source},{" "}
        <a href={data.url} target="_blank" rel="noreferrer" className="sv-link">
          informe de seguimiento de los planes hidrológicos de {data.report}
        </a>
        {data.draft && " (avance)"},{" "}
        <a href={data.islands[zone.slug].sheet} target="_blank" rel="noreferrer" className="sv-link">
          ficha de {zone.name}
        </a>
        , apartado 2.2, «Niveles piezométricos». Fichas subidas el {formatDate(data.updated)}.{" "}
        <a href="/data/agua-canarias.json" download className="sv-link">
          Datos en JSON
        </a>
        .
      </p>
    </section>
  );
}

function Cell({ text, strong = false }: { text: string | null; strong?: boolean }) {
  return (
    <td className={`sv-table__num pr-0 pl-2 ${text === null ? "text-muted" : strong ? "font-medium" : ""}`}>{text ?? "Sin dato"}</td>
  );
}
