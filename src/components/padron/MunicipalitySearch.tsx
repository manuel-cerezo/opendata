import { useDeferredValue, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { formatPopulation, municipalityPath, provinceOf, searchEntries, searchMunicipalities } from "@/lib/padron";
import { usePadronIndex } from "@/lib/queries";
import { useTrackSearch } from "@/lib/useTrackSearch";

const SHOWN = 8;

interface Props {
  /** The municipality on the page, marked in the results. */
  current?: string;
  /** Somebody opens one from here, with a click or with Enter. */
  onChoose: () => void;
}

/**
 * Savia's search with a list of links (sv-results): each result is the address of a
 * municipality. The names of all of them only load when somebody is going to search.
 */
export function MunicipalitySearch({ current, onChoose }: Props) {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [wanted, setWanted] = useState(false);
  const index = usePadronIndex(wanted);
  const entries = useMemo(() => (index.data ? searchEntries(index.data) : null), [index.data]);
  const query = useDeferredValue(text);
  const found = useMemo(() => (entries ? searchMunicipalities(entries, query) : []), [entries, query]);
  const searching = text.trim().length >= 2;
  const shown = searching ? found.slice(0, SHOWN) : [];
  useTrackSearch("municipality_searched", text, entries && searching ? found.length : undefined);

  function choose() {
    setText("");
    onChoose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // What the field says now, not what the list still shows.
    const first = entries && searchMunicipalities(entries, text)[0];
    if (!first) return;
    choose();
    navigate(municipalityPath(first.code));
  }

  function status() {
    if (!searching) return "";
    if (index.isError) return "No se han podido cargar los municipios. Recarga la página para volver a intentarlo.";
    if (!entries) return "Cargando los municipios…";
    if (found.length === 0) return "Ningún municipio se llama así. Prueba a escribir solo una parte del nombre.";
    if (found.length === 1) return "1 municipio";
    return `${formatPopulation(found.length)} municipios${found.length > SHOWN ? `. Aquí están ${SHOWN}: escribe más letras para ver otros` : ""}`;
  }

  return (
    <form role="search" className="sv-results" onSubmit={submit}>
      <div className="sv-search sv-search--xl">
        <svg className="sv-search__icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="7" cy="7" r="4.5" />
          <path d="m10.5 10.5 3 3" />
        </svg>
        <input
          type="search"
          className="sv-search__input"
          value={text}
          onFocus={() => setWanted(true)}
          onChange={(e) => {
            setWanted(true);
            setText(e.target.value);
          }}
          placeholder="Busca tu municipio"
          aria-label="Busca un municipio"
          aria-controls="municipios"
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>
      <div className="sv-results__panel">
        <ul className="sv-results__list" id="municipios" aria-label="Municipios" hidden={shown.length === 0}>
          {shown.map(({ code, name, population }) => (
            <li key={code}>
              <Link
                to={municipalityPath(code)}
                onClick={(e) => {
                  // A new tab leaves this page as it was.
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey) choose();
                }}
                aria-current={code === current ? "page" : undefined}
                className="sv-results__option"
              >
                <span className="sv-results__text">
                  <span className="sv-results__label">{name}</span>
                  <span className="sv-results__meta">
                    {provinceOf(code)?.name} · {population === null ? "ya no es un municipio" : `${formatPopulation(population)} habitantes`}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="sv-results__status" role="status">
          {status()}
        </p>
      </div>
    </form>
  );
}
