import { Link } from "react-router-dom";
import { ProvinceTemperature } from "@/components/WeekTemperature";
import { fuelProvincePath } from "@/lib/carburantes";
import { padronProvincePath } from "@/lib/padron";
import { paroProvincePath } from "@/lib/paro";
import { hasReservoirs, provincePath } from "@/lib/provincias";
import { housingProvincePath } from "@/lib/vivienda";

type Page = "embalses" | "carburantes" | "paro" | "vivienda" | "padron";

const LINK = "sv-link font-semibold text-accent";

/**
 * The temperature of the last week in its capital (OD-50), and the other pages of the same
 * province: its reservoirs (if it has any), its fuel prices, its unemployment, the value of
 * its housing (in the page of all of them, OD-65) and the people of its municipalities (OD-80).
 */
export function ProvinceLinks({ name, current }: { name: string; current: Page }) {
  const pages: { page: Page; to: string; text: string }[] = [
    ...(hasReservoirs(name) ? [{ page: "embalses" as const, to: provincePath(name), text: "sus embalses" }] : []),
    { page: "carburantes", to: fuelProvincePath(name), text: "el precio de la gasolina y el diésel hoy" },
    { page: "paro", to: paroProvincePath(name), text: "el paro, mes a mes" },
    { page: "vivienda", to: housingProvincePath(name), text: "cuánto vale la vivienda" },
    { page: "padron", to: padronProvincePath(name), text: "cuánta gente vive en cada municipio" },
  ];
  const others = pages.filter((p) => p.page !== current);
  return (
    <>
      <ProvinceTemperature province={name} />
      <p className="mt-6 max-w-2xl">
        Y en {name},{" "}
        {others.map((p, i) => (
          <span key={p.page}>
            {i > 0 && (i === others.length - 1 ? " y " : ", ")}
            <Link to={p.to} className={LINK}>
              {p.text}
            </Link>
          </span>
        ))}
        .
      </p>
    </>
  );
}
