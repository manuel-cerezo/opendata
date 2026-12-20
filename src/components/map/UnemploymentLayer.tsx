import { useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { CanaryInset, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import { track } from "@/lib/analytics";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import { formatDate } from "@/lib/format";
import { PARO_PATH, paroProvincePath } from "@/lib/paro";
import { useAffiliates, useRegisteredUnemployment, useUnemploymentMap } from "@/lib/queries";
import type { ProvinceShape } from "@/lib/spainMap";
import {
  AFFILIATES_RAMP,
  YEAR_RAMP,
  affiliatesRampClass,
  changeText,
  compareRate,
  formatChange,
  formatPeople,
  formatRate,
  monthAndYear,
  monthName,
  provinceName,
  registeredFigures,
  yearRampClass,
} from "@/lib/unemployment";

/**
 * Registered unemployment of the SEPE, every month; the rate of the EPA, every quarter; or the
 * affiliates to the Seguridad Social, every month (OD-55).
 */
export type UnemploymentSource = "sepe" | "epa" | "ss";

/** Short labels, so that the three fit in a row of the legend; the title says the whole name. */
const SOURCES: { key: UnemploymentSource; label: string; title: string }[] = [
  { key: "sepe", label: "Paro", title: "Paro registrado (SEPE), cada mes" },
  { key: "epa", label: "Tasa", title: "Tasa de paro (EPA del INE), cada trimestre" },
  { key: "ss", label: "Afiliados", title: "Afiliados a la Seguridad Social, cada mes" },
];

const LABELS: Record<UnemploymentSource, string> = {
  sepe: "Mapa del paro registrado por provincias, coloreado por cuánto ha cambiado en un año.",
  epa: "Mapa de la tasa de paro por provincias.",
  ss: "Mapa de los afiliados a la Seguridad Social por provincias, coloreado por cuánto han crecido en un año.",
};

/** Lower bound of each tint of the rate of the EPA, in percentage points. */
const RATE_RAMP = [0, 6, 8, 11, 15];

const rateColor = (rate: number) => `var(--sv-ramp-${RATE_RAMP.filter((from) => rate >= from).length})`;

const YEAR_LABELS = YEAR_RAMP.map((bound) => (bound > 0 ? `+${bound}` : `−${-bound}`));

const AFFILIATES_LABELS = AFFILIATES_RAMP.map((bound) => `+${String(bound).replace(".", ",")}`);

const LINK = "mt-2 mr-5 inline-block font-semibold text-accent underline underline-offset-3 md:mr-0 md:block";

/** To the page of the province, with its unemployment month by month. */
function ProvinceLink({ code }: { code: string }) {
  const name = provinceName.get(code);
  if (!name) return null;
  return (
    <Link to={paroProvincePath(name)} className={LINK}>
      Su paro, mes a mes
    </Link>
  );
}

const provinceAt = (e: MouseEvent<SVGSVGElement>) => (e.target instanceof Element ? e.target.getAttribute("data-province") : null);

/** Unemployment in each province: the registered one of every month (OD-49) or the rate of the EPA. */
export function UnemploymentLayer({ selected, onSelect }: LayerProps) {
  // The monthly figure in the prerendered page; the rate at a click.
  const [source, setSource] = useState<UnemploymentSource>("sepe");
  const [hover, setHover] = useState<Hover<string> | null>(null);
  const rates = useUnemploymentMap();
  const registered = useRegisteredUnemployment();
  const affiliates = useAffiliates();

  function pickSource(next: UnemploymentSource) {
    if (next === source) return;
    setSource(next);
    track("map_unemployment_changed", { layer: "paro", source: next });
  }

  const figuresOf = (code: string | null | undefined) =>
    code && registered.data ? registeredFigures(registered.data.months, registered.data.provinces[code]) : null;
  const rateOf = (code: string | null | undefined) => (code ? rates.data?.rates[code] : undefined);
  const affiliatesOf = (code: string | null | undefined) =>
    code && affiliates.data ? registeredFigures(affiliates.data.months, affiliates.data.provinces[code]) : null;

  const province = (s: ProvinceShape) => {
    let fill = "var(--land)";
    if (source === "sepe") {
      const figures = figuresOf(s.code);
      if (figures) fill = `var(--sv-ramp-${yearRampClass(figures.yearPercent)})`;
    } else if (source === "ss") {
      const figures = affiliatesOf(s.code);
      if (figures) fill = `var(--sv-ramp-${affiliatesRampClass(figures.yearPercent)})`;
    } else {
      const rate = rateOf(s.code);
      if (rate !== undefined) fill = rateColor(rate);
    }
    return <path key={s.code} data-province={s.code} d={s.d} fill={fill} stroke="var(--sv-background)" className="cursor-pointer" />;
  };
  const outlined = [selected, hover?.item];

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        label={`${LABELS[source]} Pulsa en una provincia para ver su dato. La misma información está en una tabla, con el botón «Ver como tabla».`}
        onClick={(e) => onSelect(provinceAt(e))}
        {...hoverHandlers(provinceAt, setHover)}
      >
        <MapBase province={province} outlined={outlined} />
        <CanaryInset province={province} outlined={outlined} />
      </SpainMap>

      <Legend>
        {source === "sepe" && <RegisteredLegend selected={selected} onSelect={onSelect} />}
        {source === "epa" && <RateLegend selected={selected} onSelect={onSelect} />}
        {source === "ss" && <AffiliatesLegend selected={selected} onSelect={onSelect} />}
        <div role="group" aria-label="Qué dato" className="mt-3 flex gap-1.5 text-sm">
          {SOURCES.map(({ key, label, title }) => (
            <button
              key={key}
              type="button"
              title={title}
              aria-pressed={key === source}
              onClick={() => pickSource(key)}
              className="flex-1 border border-foreground bg-background px-2 py-1.5 text-center text-foreground transition-colors hover:bg-land aria-pressed:border-accent-solid aria-pressed:bg-accent-solid aria-pressed:text-on-accent"
            >
              {label}
            </button>
          ))}
        </div>
        {source === "sepe" && <RegisteredKey />}
        {source === "epa" && <RateKey />}
        {source === "ss" && <AffiliatesKey />}
      </Legend>

      {hover && source === "sepe" && <RegisteredTooltip at={hover} figures={figuresOf(hover.item)} />}
      {hover && source === "ss" && <AffiliatesTooltip at={hover} figures={affiliatesOf(hover.item)} />}
      {hover && source === "epa" && rates.data && rateOf(hover.item) !== undefined && (
        <MapTooltip at={hover}>
          <TooltipTitle>{provinceName.get(hover.item)}</TooltipTitle>
          <p className="sv-datatip__value">
            <strong className="font-semibold">{formatRate(rateOf(hover.item)!)} %</strong> de paro
          </p>
          <p className="sv-datatip__note">{compareRate(rateOf(hover.item)! - rates.data.spain)}</p>
        </MapTooltip>
      )}
    </>
  );
}

/** «Afiliados a la Seguridad Social: 438.000, +2,1 % en un año.» (OD-55), in Spain without `code`. */
function AffiliatesLine({ code }: { code?: string }) {
  const { data } = useAffiliates();
  const figures = data ? registeredFigures(data.months, code ? data.provinces[code] : data.spain) : null;
  if (!figures) return null;
  return (
    <p className="mt-2">
      Afiliados a la Seguridad Social: {formatPeople(figures.count)}, {formatChange(figures.yearPercent)} en un año.
    </p>
  );
}

function RegisteredLegend({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useRegisteredUnemployment();
  if (!data) return <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />;
  const local = selected ? registeredFigures(data.months, data.provinces[selected]) : null;
  if (selected && local) {
    return (
      <>
        <LegendTitle>{provinceName.get(selected)}</LegendTitle>
        <p>
          En {monthAndYear(local.month)} había {formatPeople(local.count)} personas apuntadas al paro:{" "}
          {changeText(local.monthChange, local.monthPercent, `en ${monthName(local.previousMonth)}`)} y{" "}
          {changeText(local.yearChange, local.yearPercent, "hace un año")}.
        </p>
        <AffiliatesLine code={selected} />
        <ProvinceLink code={selected} />
        <BackToSpain onClick={() => onSelect(null)} />
      </>
    );
  }
  const spain = registeredFigures(data.months, data.spain);
  if (!spain) return null;
  return (
    <>
      <LegendTitle>Paro registrado</LegendTitle>
      <p>
        En {monthAndYear(spain.month)}, {formatPeople(spain.count)} de personas estaban apuntadas al paro en España:{" "}
        {changeText(spain.monthChange, spain.monthPercent, `en ${monthName(spain.previousMonth)}`)} y{" "}
        {changeText(spain.yearChange, spain.yearPercent, "hace un año")}.
      </p>
      <AffiliatesLine />
      <Link to={PARO_PATH} className="mt-2 inline-block font-semibold text-accent underline underline-offset-3 md:block">
        El paro en cada provincia
      </Link>
    </>
  );
}

/** Ramp of five tints, with a label on the lower bound of each but the first. */
function RampKey({ labels }: { labels: string[] }) {
  return (
    <div className="mt-4 flex text-xs">
      {[0, ...labels].map((_, i) => (
        <span key={i} className="flex-1">
          <span className="mb-1 block h-3 border-y border-l border-foreground last:border-r" style={{ background: `var(--sv-ramp-${i + 1})` }} />
          {i > 0 && labels[i - 1]}
          {i === labels.length && " %"}
        </span>
      ))}
    </div>
  );
}

function RegisteredKey() {
  const { data } = useRegisteredUnemployment();
  return (
    <>
      <RampKey labels={YEAR_LABELS} />
      <p className="mt-1 text-xs">Cambio frente al mismo mes del año anterior. Cuanto más intenso el color, más ha subido.</p>
      <p className="mt-3 text-xs text-muted">
        No es la tasa de la EPA: cuenta cada mes a quien está apuntado sin trabajo en las oficinas de empleo. La EPA es una
        encuesta trimestral y cuenta también a quien busca trabajo sin apuntarse.
      </p>
      {data && (
        <p className="mt-3 text-xs text-muted">
          Fuente:{" "}
          <a href={data.source.url} className="underline underline-offset-2">
            SEPE
          </a>
          , paro registrado de {monthAndYear(data.months.at(-1)!)}, sumando sus municipios.
        </p>
      )}
    </>
  );
}

function RegisteredTooltip({ at, figures }: { at: Hover<string>; figures: ReturnType<typeof registeredFigures> }) {
  if (!figures) return null;
  return (
    <MapTooltip at={at}>
      <TooltipTitle>{provinceName.get(at.item)}</TooltipTitle>
      <p className="sv-datatip__value">
        <strong className="font-semibold">{formatPeople(figures.count)}</strong> en el paro
      </p>
      <p className="sv-datatip__note">{formatChange(figures.yearPercent)} en un año</p>
    </MapTooltip>
  );
}

function AffiliatesLegend({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useAffiliates();
  if (!data) return <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />;
  const local = selected ? registeredFigures(data.months, data.provinces[selected]) : null;
  if (selected && local) {
    return (
      <>
        <LegendTitle>{provinceName.get(selected)}</LegendTitle>
        <p>
          En {monthAndYear(local.month)} tenía {formatPeople(local.count)} afiliados a la Seguridad Social:{" "}
          {changeText(local.monthChange, local.monthPercent, `en ${monthName(local.previousMonth)}`)} y{" "}
          {changeText(local.yearChange, local.yearPercent, "hace un año")}.
        </p>
        <ProvinceLink code={selected} />
        <BackToSpain onClick={() => onSelect(null)} />
      </>
    );
  }
  const spain = registeredFigures(data.months, data.spain);
  if (!spain) return null;
  return (
    <>
      <LegendTitle>Afiliados a la Seguridad Social</LegendTitle>
      <p>
        En {monthAndYear(spain.month)} había {formatPeople(spain.count)} de afiliados en España:{" "}
        {changeText(spain.monthChange, spain.monthPercent, `en ${monthName(spain.previousMonth)}`)} y{" "}
        {changeText(spain.yearChange, spain.yearPercent, "hace un año")}.
      </p>
      <Link to={PARO_PATH} className="mt-2 inline-block font-semibold text-accent underline underline-offset-3 md:block">
        El paro y los afiliados en cada provincia
      </Link>
    </>
  );
}

function AffiliatesKey() {
  const { data } = useAffiliates();
  return (
    <>
      <RampKey labels={AFFILIATES_LABELS} />
      <p className="mt-1 text-xs">Cambio frente al mismo mes del año anterior. Cuanto más intenso el color, más han crecido.</p>
      <p className="mt-3 text-xs text-muted">
        Cuenta altas, no personas: quien tiene dos empleos cuenta dos veces. Cada alta va a la provincia donde se cotiza.
      </p>
      {data && (
        <p className="mt-3 text-xs text-muted">
          Fuente:{" "}
          <a href={data.source.url} className="underline underline-offset-2">
            Seguridad Social
          </a>
          , afiliados medios de {monthAndYear(data.months.at(-1)!)}, actualizada el {formatDate(data.updated)}.
        </p>
      )}
    </>
  );
}

function AffiliatesTooltip({ at, figures }: { at: Hover<string>; figures: ReturnType<typeof registeredFigures> }) {
  if (!figures) return null;
  return (
    <MapTooltip at={at}>
      <TooltipTitle>{provinceName.get(at.item)}</TooltipTitle>
      <p className="sv-datatip__value">
        <strong className="font-semibold">{formatPeople(figures.count)}</strong> afiliados
      </p>
      <p className="sv-datatip__note">{formatChange(figures.yearPercent)} en un año</p>
    </MapTooltip>
  );
}

function RateLegend({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useUnemploymentMap();
  if (!data) return <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />;
  const rate = selected ? data.rates[selected] : undefined;
  if (selected && rate !== undefined) {
    return (
      <>
        <LegendTitle>{provinceName.get(selected)}</LegendTitle>
        <p>
          Su tasa de paro es del {formatRate(rate)}&nbsp;%. {compareRate(rate - data.spain)}
        </p>
        <ProvinceLink code={selected} />
        <BackToSpain onClick={() => onSelect(null)} />
      </>
    );
  }
  return (
    <>
      <LegendTitle>La tasa de paro</LegendTitle>
      <p>
        La media de España es del {formatRate(data.spain)}&nbsp;% ({formatEuroPeriod(data.period)}).
      </p>
    </>
  );
}

function RateKey() {
  return (
    <>
      <div className="mt-4 flex text-xs">
        {RATE_RAMP.map((from, i) => (
          <span key={from} className="flex-1">
            <span className="mb-1 block h-3 border-y border-l border-foreground last:border-r" style={{ background: `var(--sv-ramp-${i + 1})` }} />
            {from}
            {i === RATE_RAMP.length - 1 && " %"}
          </span>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">
        Fuente: INE, Encuesta de Población Activa. Es una encuesta trimestral; el paro registrado del SEPE sale cada mes.
      </p>
    </>
  );
}
