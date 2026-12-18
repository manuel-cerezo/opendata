import { Link } from "react-router-dom";
import { ProvinceTemperature } from "@/components/WeekTemperature";
import { fuelProvincePath } from "@/lib/carburantes";
import { paroProvincePath } from "@/lib/paro";
import { hasReservoirs, provincePath } from "@/lib/provincias";

type Page = "embalses" | "carburantes" | "paro";

const LINK = "font-semibold text-accent underline underline-offset-3";

/**
 * The temperature of the last week in its capital (OD-50), and the other pages of the same
 * province: its reservoirs (if it has any), its fuel prices and its unemployment.
 */
export function ProvinceLinks({ name, current }: { name: string; current: Page }) {
  const pages: { page: Page; to: string; text: string }[] = [
    ...(hasReservoirs(name) ? [{ page: "embalses" as const, to: provincePath(name), text: "sus embalses" }] : []),
    { page: "carburantes", to: fuelProvincePath(name), text: "el precio de la gasolina y el diésel hoy" },
    { page: "paro", to: paroProvincePath(name), text: "el paro, mes a mes" },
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
