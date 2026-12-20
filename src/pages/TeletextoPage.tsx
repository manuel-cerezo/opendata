import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, ScrollRestoration, useNavigate, useParams } from "react-router-dom";
import { track } from "@/lib/analytics";
import type { Reservoir, ReservoirSnapshot } from "@/lib/api/embalses";
import { fillPercent, formatVolume } from "@/lib/embalses";
import { useRainForecast, useReservoirs } from "@/lib/queries";
import { RAIN_LEVELS, RAIN_MAP, rainLevel, rainMap, rainyPlaces } from "@/lib/rain";
import {
  BASINS,
  EMPTIEST,
  FRONT,
  FULLEST,
  RAIN,
  blockGraph,
  mosaic,
  teletextPage,
  type TeletextBasin,
  type TeletextPage,
} from "@/lib/teletext";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

/** How long each subpage stays on screen. */
const ROTATION = 8000;

const pageUrl = (page: number) => `/embalses/teletexto/${page}`;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function TeletextoPage() {
  const { page } = useParams<{ page: string }>();
  useDocumentMeta(
    "Teletexto de los embalses",
    "Los embalses de España en el teletexto, como en la tele de toda la vida: página 200.",
    // The front page, with or without its number (src/prerender.tsx).
    { canonical: page === String(FRONT) ? "/embalses/teletexto" : undefined },
  );
  const { data, isError, error, refetch } = useReservoirs();

  return (
    <div className="flex min-h-dvh items-center justify-center bg-tt-black font-teletext text-tt-white [color-scheme:dark] [&_:focus-visible]:outline-tt-white">
      <main className="crt-on @container w-full max-w-[min(60rem,125dvh)] p-4 sm:p-6">
        {data ? (
          <Screen number={/^\d{3}$/.test(page ?? "") ? Number(page) : FRONT} snapshot={data} />
        ) : isError ? (
          <div className="text-2xl" role="alert">
            <p className="text-tt-red">SIN SEÑAL</p>
            <p>{error.message}</p>
            <button onClick={() => refetch()} className="mt-4 bg-tt-yellow px-3 text-tt-black">
              Reintentar
            </button>
          </div>
        ) : (
          <p className="text-2xl text-tt-green" role="status">
            Buscando la página…
          </p>
        )}
      </main>
      <ScrollRestoration />
    </div>
  );
}

function Screen({ number, snapshot }: { number: number; snapshot: ReservoirSnapshot }) {
  const navigate = useNavigate();
  /** Digits typed so far, and the page the counter goes through while it searches. */
  const [typed, setTyped] = useState("");
  const [searching, setSearching] = useState<number | null>(null);
  const timer = useRef<number>(undefined);

  const [subpage, setSubpage] = useState(0);
  useEffect(() => setSubpage(0), [number]);
  const page = teletextPage(number, snapshot, subpage);
  const subpages = page.kind === "reservoirs" ? page.subpages : 1;

  useEffect(() => {
    if (subpages === 1 || typed || reducedMotion()) return;
    const id = window.setTimeout(() => setSubpage((s) => s + 1), ROTATION);
    return () => window.clearTimeout(id);
  }, [subpages, subpage, typed]);

  useEffect(() => () => window.clearInterval(timer.current), []);

  /** The counter runs up to the page before showing it, as on a real set. */
  const tune = useCallback(
    (target: number, byDigits = false) => {
      track("teletext_tuned", { page: target, from: number, by_digits: byDigits });
      window.clearInterval(timer.current);
      setTyped("");
      const arrive = () => {
        setSearching(null);
        setSubpage(0);
        navigate(pageUrl(target));
      };
      if (reducedMotion()) return arrive();
      let step = 0;
      timer.current = window.setInterval(() => {
        step++;
        setSearching(Math.round(number + ((target - number) * step) / 8));
        if (step === 8) {
          window.clearInterval(timer.current);
          arrive();
        }
      }, 45);
    },
    [navigate, number],
  );

  const press = useCallback(
    (digit: string) => {
      const next = typed + digit;
      if (next.length < 3) setTyped(next);
      else tune(Number(next), true);
    },
    [typed, tune],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Escape") navigate("/embalses");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, navigate]);

  const entry = typed.padEnd(3, "_");
  return (
    <div className="text-[clamp(1.25rem,3.4cqw,2rem)] leading-[1.06]">
      <div className="flex justify-between gap-3 whitespace-nowrap">
        <span className={searching !== null ? "text-tt-green" : ""}>
          P{searching ?? (typed ? entry : number)}
        </span>
        <span className="text-tt-green">OPENDATA</span>
        {subpages > 1 ? (
          <button onClick={() => setSubpage((s) => s + 1)} aria-label="Siguiente subpágina" className="hover:bg-tt-blue">
            {page.kind === "reservoirs" && page.subpage + 1}/{subpages}
          </button>
        ) : (
          <span>{today()}</span>
        )}
        <Clock />
      </div>

      <div className="my-[0.4em] mb-[0.55em] flex min-h-[3.3em] items-center justify-between gap-4 bg-tt-blue px-[0.6em] py-[0.25em] text-tt-yellow">
        <h1 className="font-teletext text-[clamp(1.75rem,7.4cqw,4.2rem)] font-normal uppercase leading-[0.85] tracking-wide">
          {page.title}
        </h1>
        {"percent" in page && page.percent !== undefined && <Mosaic text={`${Math.round(page.percent)}%`} />}
      </div>

      <div className="min-h-[11.8em]">
        <Body page={page} snapshot={snapshot} onTune={tune} />
      </div>

      <div className="mt-[0.6em] grid grid-cols-2 gap-2 text-center text-tt-black sm:grid-cols-4">
        {number === FRONT ? (
          <button className="bg-tt-red py-1" onClick={() => tune(BASINS)}>
            Cuencas
          </button>
        ) : (
          <button className="bg-tt-red py-1" onClick={() => tune(FRONT)}>
            Portada
          </button>
        )}
        <button className="bg-tt-green py-1" onClick={() => tune(FULLEST)}>
          Más llenos
        </button>
        <button className="bg-tt-yellow py-1" onClick={() => tune(EMPTIEST)}>
          Más vacíos
        </button>
        <Link to="/embalses" className="bg-tt-cyan py-1">
          Volver al atlas
        </Link>
      </div>

      <div className="mt-2 grid grid-cols-5 items-center gap-1.5 text-[0.9em] sm:flex">
        <span className="col-span-5 mr-1 whitespace-nowrap text-tt-cyan">Ir a la página {entry}</span>
        {[..."1234567890"].map((digit) => (
          <button
            key={digit}
            onClick={() => press(digit)}
            aria-label={`Tecla ${digit}`}
            className="bg-tt-key py-1.5 hover:bg-tt-key-hover sm:flex-1 sm:py-0.5"
          >
            {digit}
          </button>
        ))}
      </div>

      {number === RAIN && (
        <p className="mt-3 text-[0.7em] text-tt-note">
          Previsión de{" "}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
            Open-Meteo
          </a>{" "}
          para la capital de cada provincia.
        </p>
      )}
      {number === FRONT && (
        <p className="mt-3 text-[0.7em] text-tt-note">
          Datos del boletín hidrológico del MITECO del {snapshot.date.split("-").reverse().join("/")}.
        </p>
      )}
      <p className="mt-3 text-[0.7em] text-tt-note">
        <Link to="/privacidad" className="underline underline-offset-2">Privacidad y estadísticas</Link>
      </p>
    </div>
  );
}

interface BodyProps {
  page: TeletextPage;
  snapshot: ReservoirSnapshot;
  onTune: (page: number) => void;
}

function Body({ page, snapshot, onTune }: BodyProps) {
  switch (page.kind) {
    case "front":
      return <Front basins={page.basins} snapshot={snapshot} onTune={onTune} />;
    case "basins":
      return (
        <div className="sm:columns-2 sm:gap-x-7">
          {page.basins.map((b, i) => (
            <button
              key={b.page}
              onClick={() => onTune(b.page)}
              className="grid w-full grid-cols-[1.8em_1fr_auto] whitespace-nowrap text-left hover:bg-tt-blue"
            >
              <span className="text-tt-yellow">{b.page}</span>
              <span className={stripe(i)}>{b.name}</span>
              <span>{Math.round(b.percent)}%</span>
            </button>
          ))}
        </div>
      );
    case "reservoirs":
      return page.rows.map((r, i) => <ReservoirRow key={r.id} reservoir={r} className={stripe(i)} />);
    case "rain":
      return <Rain />;
    case "missing":
      return (
        <div className="pt-[3.5em] text-center">
          <p>Esta página no se emite.</p>
          <p className="mt-[1em] text-tt-yellow">
            Prueba con la {FRONT} o la {RAIN}.
          </p>
        </div>
      );
  }
}

const stripe = (i: number) => (i % 2 ? "text-tt-cyan" : "");

function ReservoirRow({ reservoir: r, className }: { reservoir: Reservoir; className: string }) {
  const percent = fillPercent(r);
  return (
    <div className="grid grid-cols-[8.4em_1fr_2.1em] items-center gap-2.5 whitespace-nowrap sm:grid-cols-[8.6em_4.6em_1fr_2.1em]">
      <span className={`overflow-hidden ${className}`}>{r.name.slice(0, 21)}</span>
      <span className="hidden text-right text-tt-yellow sm:block">{formatVolume(r.water)} hm³</span>
      <Blocks percent={percent} />
      <span className="text-right">{Math.round(percent)}%</span>
    </div>
  );
}

function Front({ basins, snapshot, onTune }: { basins: TeletextBasin[]; snapshot: ReservoirSnapshot; onTune: (page: number) => void }) {
  const { water, capacity, weekChange, yearAgo } = snapshot.totals;
  const index: [string, number][] = [
    ["Todas las cuencas", BASINS],
    ["Los más llenos", FULLEST],
    ["Los más vacíos", EMPTIEST],
    ["¿Dónde lloverá?", RAIN],
  ];
  return (
    <>
      <div className="grid gap-x-7 gap-y-3 sm:grid-cols-2">
        <div>
          {basins.slice(0, 7).map((b, i) => (
            <button
              key={b.page}
              onClick={() => onTune(b.page)}
              className="grid w-full grid-cols-[5.6em_1fr_2.1em] items-center gap-2.5 whitespace-nowrap text-left hover:bg-tt-blue"
            >
              <span className={stripe(i)}>{b.name}</span>
              <Blocks percent={b.percent} />
              <span className="text-right">{Math.round(b.percent)}%</span>
            </button>
          ))}
        </div>
        <div>
          <p className="text-tt-yellow">DOS AÑOS DE AGUA</p>
          <Graph history={snapshot.history} />
          <p>
            {formatVolume(water)} de {formatVolume(capacity)} hm³
          </p>
          {weekChange !== null && <Change value={weekChange}>esta semana</Change>}
          {yearAgo !== null && <Change value={water - yearAgo}>en un año</Change>}
        </div>
      </div>
      <div className="mt-[0.55em] grid gap-x-7 sm:grid-cols-2">
        {index.map(([label, page]) => (
          <button
            key={page}
            onClick={() => onTune(page)}
            className="flex gap-[0.4em] overflow-hidden whitespace-nowrap text-left hover:bg-tt-blue"
          >
            {label}
            <span className="flex-1 overflow-hidden text-tt-dots" aria-hidden="true">
              {".".repeat(80)}
            </span>
            <span className="text-tt-yellow">{page}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Change({ value, children }: { value: number; children: ReactNode }) {
  const rounded = Math.round(value);
  return (
    <p className={rounded < 0 ? "text-tt-red" : "text-tt-green"}>
      <span aria-hidden="true">{rounded < 0 ? "▼" : "▲"}</span>
      <span className="sr-only">{rounded < 0 ? "Menos" : "Más"}</span> {formatVolume(Math.abs(rounded))} {children}
    </p>
  );
}

function Blocks({ percent }: { percent: number }) {
  const tone = percent >= 60 ? "bg-tt-green" : percent >= 50 ? "bg-tt-yellow" : "bg-tt-red";
  return (
    <span className="block h-[0.66em] bg-tt-track" aria-hidden="true">
      {/* Teletext graphics have no half blocks. */}
      <span className={`block h-full ${tone}`} style={{ width: `${Math.min(100, Math.round(percent / 5) * 5)}%` }} />
    </span>
  );
}

const GRAPH_ROWS = 16;

function Graph({ history }: { history: ReservoirSnapshot["history"] }) {
  const columns = blockGraph(history, 104, GRAPH_ROWS);
  return (
    <svg
      viewBox={`0 0 ${columns.length * 6} ${GRAPH_ROWS * 6}`}
      className="my-1 block w-full"
      role="img"
      aria-label="Agua embalsada en los dos últimos años"
    >
      {columns.map((height, x) =>
        Array.from({ length: height }, (_, y) => (
          <rect
            key={`${x}-${y}`}
            x={x * 6}
            y={(GRAPH_ROWS - 1 - y) * 6}
            width={5.4}
            height={5.4}
            fill={y === height - 1 ? "var(--color-tt-cyan)" : "var(--color-tt-deep-blue)"}
          />
        )),
      )}
    </svg>
  );
}

function Mosaic({ text }: { text: string }) {
  const { cells, width, height } = mosaic(text);
  return (
    <svg
      viewBox={`0 0 ${width * 10} ${height * 10}`}
      className="h-[2.75em] w-auto shrink-0 fill-tt-white"
      role="img"
      aria-label={text}
    >
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x * 10} y={y * 10} width={10.2} height={10.2} />
      ))}
    </svg>
  );
}

const RAINY_ROWS = 8;

/** Where it will rain this week: the weather map, and the wettest places. */
function Rain() {
  const { data, isError, refetch } = useRainForecast();

  if (isError && !data) {
    return (
      <div className="pt-[3.5em] text-center">
        <p>No llega la previsión del tiempo.</p>
        <button onClick={() => refetch()} className="mt-[1em] bg-tt-yellow px-3 text-tt-black">
          Reintentar
        </button>
      </div>
    );
  }
  if (!data) {
    return (
      <p className="pt-[3.5em] text-center text-tt-green" role="status">
        Mirando al cielo…
      </p>
    );
  }

  const places = rainyPlaces(data);
  const dry = Object.keys(data.provinces).length - places.length;
  return (
    <div className="grid gap-x-7 gap-y-3 sm:grid-cols-[1.06fr_1fr]">
      <div>
        <svg viewBox={`0 0 ${RAIN_MAP.columns * 6} ${RAIN_MAP.rows * 6}`} className="block w-full" aria-hidden="true">
          {rainMap(data).map((cells, level) => (
            <path
              key={level}
              fill={RAIN_LEVELS[level].color}
              d={cells.map(([x, y]) => `M${x * 6} ${y * 6}h5.4v5.4h-5.4z`).join("")}
            />
          ))}
          <rect
            x={RAIN_MAP.canary.x * 6}
            y={RAIN_MAP.canary.y * 6}
            width={RAIN_MAP.canary.width * 6 - 1}
            height={RAIN_MAP.canary.height * 6}
            fill="none"
            stroke="var(--color-tt-white)"
            strokeWidth={1.2}
          />
          <g className="fill-tt-white text-[15px]">
            <text x={(RAIN_MAP.canary.x + 1) * 6} y={(RAIN_MAP.canary.y + 2.5) * 6}>
              Canarias
            </text>
            {RAIN_MAP.cities.map((c) => (
              <text key={c.code} x={(c.x + c.width + 0.7) * 6} y={(c.y + 1.2) * 6}>
                {c.name}
              </text>
            ))}
          </g>
        </svg>
        <p className="mt-[0.2em] flex justify-between whitespace-nowrap text-[0.8em]">
          {RAIN_LEVELS.map(({ label, color }) => (
            <span key={label} className="flex items-center gap-[0.35em]">
              <span className="size-[0.6em]" style={{ background: color }} aria-hidden="true" />
              {label}
            </span>
          ))}
        </p>
      </div>
      <div>
        <p className="text-tt-yellow">DE AQUÍ AL {shortDate(data.days.at(-1)!)}</p>
        {places.length === 0 ? (
          <p className="mt-[0.5em]">No se espera lluvia en ninguna capital.</p>
        ) : (
          <>
            <table className="mt-[0.3em] w-full whitespace-nowrap">
              <thead className="text-left text-tt-note">
                <tr>
                  <th className="font-normal">Llueve en</th>
                  <th className="font-normal">desde</th>
                  <th className="text-right font-normal">l/m²</th>
                </tr>
              </thead>
              <tbody>
                {places.slice(0, RAINY_ROWS).map((p) => (
                  <tr key={p.code}>
                    <td>{p.name}</td>
                    <td>{shortDate(p.from)}</td>
                    <td className="text-right" style={{ color: RAIN_LEVELS[Math.min(2, rainLevel(p.total))].color }}>
                      {Math.round(p.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {dry > 0 && <p className="mt-[0.3em] text-tt-yellow">En {dry} capitales, casi nada.</p>}
          </>
        )}
      </div>
    </div>
  );
}

function teletextDate(date: Date, options: Intl.DateTimeFormatOptions): string {
  const parts = new Intl.DateTimeFormat("es-ES", options).formatToParts(date).filter((p) => p.type !== "literal");
  return parts.map((p) => p.value.replace(".", "").toUpperCase()).join(" ");
}

/** "JUE 10 DIC" */
const today = () => teletextDate(new Date(), { weekday: "short", day: "numeric", month: "short" });

/** "JUE 10", from an ISO date. */
const shortDate = (iso: string) => teletextDate(new Date(`${iso}T12:00`), { weekday: "short", day: "numeric" });

function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <span className="text-tt-yellow">{now.toLocaleTimeString("es-ES", { hour12: false })}</span>;
}
