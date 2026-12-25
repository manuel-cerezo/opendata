import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ChangeStats, Evolution, Sexes, Stat } from "@/components/padron/PadronParts";
import type { PadronProvince } from "@/lib/api/padron";
import {
  formatPopulation,
  mergedInto,
  municipalityPath,
  municipalityRows,
  padronFigures,
  padronProvincePath,
  provinceOf,
} from "@/lib/padron";

interface Props {
  code: string;
  data: PadronProvince;
  /** Take the focus to its name: it has just been chosen in the search. */
  focus: boolean;
}

/** The people of a municipality: the last year, how they have changed and the figure of each year. */
export function MunicipalitySheet({ code, data, focus }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);

  const [name, population, sexes] = data.municipalities[code];
  const figures = padronFigures(data.years, population)!;
  const province = provinceOf(code)!;
  const rows = municipalityRows(data);
  const rank = rows.findIndex((m) => m.code === code) + 1;
  const heir = mergedInto(code);
  const exists = figures.year === data.years.at(-1);

  return (
    <section className="mt-8 border-t border-foreground pt-6" aria-labelledby="municipio">
      <h2 id="municipio" ref={heading} tabIndex={-1} className="text-3xl text-foreground">
        {name}
      </h2>
      <p className="mt-1 text-muted">
        <Link to={padronProvincePath(province.name)} className="sv-link">
          {province.name}
        </Link>
      </p>

      {!exists && (
        <p className="mt-4 max-w-2xl">
          Ya no es un municipio: su última cifra es la de {figures.year}.
          {heir && data.municipalities[heir] && (
            <>
              {" "}
              Desde {figures.year + 1} cuenta en{" "}
              <Link to={municipalityPath(heir)} className="sv-link font-semibold text-accent">
                {data.municipalities[heir][0]}
              </Link>
              .
            </>
          )}
        </p>
      )}

      <div className="mt-6 grid gap-x-8 gap-y-6 grid-cols-2 sm:grid-cols-[2fr_1fr_1fr]">
        <Stat large label={`Habitantes a 1 de enero de ${figures.year}`} value={formatPopulation(figures.population)} />
        <ChangeStats figures={figures} format={formatPopulation} />
      </div>

      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
        {exists && rows.length > 1 && (
          <>
            {rank === 1 ? "Es el municipio con más habitantes" : `Es el ${rank}.º municipio con más habitantes`} de los {rows.length} de{" "}
            {province.name}.{" "}
          </>
        )}
        {figures.peak.year === figures.year
          ? figures.since < figures.year && `Es su máximo desde ${figures.since}.`
          : `Su máximo desde ${figures.since} fue de ${formatPopulation(figures.peak.population)}, en ${figures.peak.year}.`}
      </p>

      <Sexes people={figures.population} sexes={sexes} year={figures.year} />

      <h3 className="mt-8 mb-3 text-xl text-foreground">Cómo ha cambiado</h3>
      <Evolution years={data.years} population={population} label={`Población de ${name}, cada año desde ${figures.since}`} />

      <details className="group mt-4 border-y border-border">
        <summary className="cursor-pointer list-none py-2.5 font-semibold text-accent [&::-webkit-details-marker]:hidden">
          <span className="mr-1.5 inline-block transition-transform group-open:rotate-90" aria-hidden="true">
            ▸
          </span>
          La cifra de cada año
        </summary>
        <table className="sv-table mb-4 max-w-sm">
          <caption className="sr-only">Habitantes de {name}, cada año</caption>
          <thead>
            <tr>
              <th scope="col">Año</th>
              <th scope="col" className="sv-table__num">
                Habitantes
              </th>
            </tr>
          </thead>
          <tbody>
            {data.years
              .map((year, i) => ({ year, people: population[i] }))
              .filter(({ people }) => people !== null)
              .reverse()
              .map(({ year, people }) => (
                <tr key={year}>
                  <th scope="row">{year}</th>
                  <td className="sv-table__num">{formatPopulation(people!)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
