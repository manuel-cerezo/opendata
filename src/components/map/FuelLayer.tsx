import { useState, type MouseEvent } from "react";
import { Link } from "react-router-dom";
import { CanaryInset, MapBase } from "@/components/map/MapBase";
import { BackToSpain, Legend, LegendTitle, SpainMap, Waiting, type LayerProps } from "@/components/map/MapPanel";
import { MapTooltip, TooltipTitle, hoverHandlers, type Hover } from "@/components/map/MapTooltip";
import { track } from "@/lib/analytics";
import type { Fuel } from "@/lib/api/carburantes";
import { FUEL_KEYS, FUEL_PATH, FUEL_RAMP, FUELS, centsText, formatPrice, fuelProvincePath, fuelRampClass, pricesWhen } from "@/lib/carburantes";
import { useFuelPrices } from "@/lib/queries";
import type { ProvinceShape } from "@/lib/spainMap";
import { provinceName } from "@/lib/unemployment";

/** Where each tint starts, from the cheapest to the dearest, in cents against the average. */
const RAMP_LABELS = FUEL_RAMP.map((bound) => (bound > 0 ? `+${bound}` : `−${-bound}`));

/** The price of petrol or diesel in each province, against the average of Spain (OD-53). */
export function FuelLayer({ selected, onSelect }: LayerProps) {
  const { data, isError, error, refetch } = useFuelPrices();
  // Petrol in the prerendered page; diesel at a click.
  const [fuel, setFuel] = useState<Fuel>("g95");
  const [hover, setHover] = useState<Hover<string> | null>(null);
  const spain = data?.spain[fuel] ?? null;
  const priceOf = (code: string | null | undefined) => (code ? (data?.provinces[code]?.[fuel] ?? null) : null);

  function pickFuel(next: Fuel) {
    if (next === fuel) return;
    setFuel(next);
    track("map_fuel_changed", { layer: "carburantes", fuel: next });
  }

  const province = (s: ProvinceShape) => {
    const price = priceOf(s.code);
    return (
      <path
        key={s.code}
        data-province={s.code}
        d={s.d}
        fill={price === null || spain === null ? "var(--land)" : `var(--sv-ramp-${fuelRampClass(price, spain)})`}
        stroke="var(--sv-background)"
        className="cursor-pointer"
      />
    );
  };
  const provinceAt = (e: MouseEvent<SVGSVGElement>) =>
    e.target instanceof Element ? e.target.getAttribute("data-province") : null;
  const outlined = [selected, hover?.item];
  const price = priceOf(selected);
  const name = selected ? provinceName.get(selected) : undefined;
  const hoverPrice = priceOf(hover?.item);

  return (
    <>
      <SpainMap
        onInteractionStart={() => setHover(null)}
        label="Mapa del precio de la gasolina y el diésel por provincias. Pulsa en una provincia para ver su precio. La misma información está en una tabla, con el botón «Ver como tabla»."
        onClick={(e) => onSelect(provinceAt(e))}
        {...hoverHandlers(provinceAt, setHover)}
      >
        <MapBase province={province} outlined={outlined} />
        <CanaryInset province={province} outlined={outlined} />
      </SpainMap>

      <Legend>
        {data && name && price !== null && spain !== null ? (
          <>
            <LegendTitle>{name}</LegendTitle>
            <p>
              {capitalize(FUELS[fuel].the)} cuesta {formatPrice(price)}&nbsp;€ el litro: {centsText(price, spain)} la media de
              España.
            </p>
            <Link
              to={fuelProvincePath(name)}
              className="mt-2 mr-5 inline-block font-semibold text-accent underline underline-offset-3 md:mr-0 md:block"
            >
              Sus gasolineras más baratas
            </Link>
            <BackToSpain onClick={() => onSelect(null)} />
          </>
        ) : data && spain !== null ? (
          <>
            <LegendTitle>Precio {fuel === "g95" ? "de la gasolina" : "del diésel"}</LegendTitle>
            <p>
              El litro de {fuel === "g95" ? "gasolina 95" : "diésel"} cuesta de media {formatPrice(spain)}&nbsp;€ en España.
            </p>
            <Link
              to={FUEL_PATH}
              className="mt-2 inline-block font-semibold text-accent underline underline-offset-3 md:block"
            >
              Precio en cada provincia
            </Link>
          </>
        ) : (
          <Waiting error={isError ? error.message : null} onRetry={() => refetch()} />
        )}
        <div role="group" aria-label="Carburante" className="mt-3 flex gap-1.5 text-sm">
          {FUEL_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === fuel}
              onClick={() => pickFuel(key)}
              className="flex-1 border border-foreground bg-background px-2 py-1.5 text-center text-foreground transition-colors hover:bg-land aria-pressed:border-accent-solid aria-pressed:bg-accent-solid aria-pressed:text-on-accent"
            >
              {FUELS[key].short}
            </button>
          ))}
        </div>
        <div className="mt-4 flex text-xs">
          {[0, ...FUEL_RAMP].map((_, i) => (
            <span key={i} className="flex-1">
              <span
                className="mb-1 block h-3 border-y border-l border-foreground last:border-r"
                style={{ background: `var(--sv-ramp-${i + 1})` }}
              />
              {i > 0 && RAMP_LABELS[i - 1]}
            </span>
          ))}
        </div>
        <p className="mt-1 text-xs">Céntimos por litro frente a la media de España. Cuanto más intenso el color, más caro.</p>
        {data && (
          <p className="mt-3 text-xs text-muted">
            Fuente: Ministerio para la Transición Ecológica, precios del {pricesWhen(data.date, data.time)}.
          </p>
        )}
      </Legend>

      {hover && data && hoverPrice !== null && spain !== null && (
        <MapTooltip at={hover}>
          <TooltipTitle>{provinceName.get(hover.item)}</TooltipTitle>
          <p className="sv-datatip__value">
            <strong className="font-semibold">{formatPrice(hoverPrice)} €/l</strong> {fuel === "g95" ? "la gasolina 95" : "el diésel"}
          </p>
          <p className="sv-datatip__note">{capitalize(centsText(hoverPrice, spain))} la media.</p>
        </MapTooltip>
      )}
    </>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
