import { Link } from "react-router-dom";
import type { Column } from "@/components/map/SortableTable";
import type { FuelAverages } from "@/lib/api/carburantes";
import { FUEL_KEYS, FUELS, formatCents, formatPrice, fuelProvincePath, type FuelProvince } from "@/lib/carburantes";

const LINK = "underline underline-offset-2 hover:text-accent";
const NO_DATA = <span className="text-muted">sin dato</span>;

/** The columns of the table of provinces: each fuel, and its cents against the average of Spain. */
export function fuelColumns(spain: FuelAverages): Column<FuelProvince>[] {
  return [
    {
      key: "name",
      label: "Provincia",
      value: (p) => p.name,
      render: (p) => (
        <Link to={fuelProvincePath(p.name)} className={LINK}>
          {p.name}
        </Link>
      ),
    },
    ...FUEL_KEYS.flatMap((fuel): Column<FuelProvince>[] => [
      {
        key: fuel,
        label: FUELS[fuel].short,
        numeric: true,
        value: (p) => p.prices[fuel],
        render: (p) => (p.prices[fuel] === null ? NO_DATA : `${formatPrice(p.prices[fuel]!)} €`),
      },
      {
        key: `${fuel}-diff`,
        label: "Frente a España",
        numeric: true,
        value: (p) => p.prices[fuel],
        render: (p) => (p.prices[fuel] === null || spain[fuel] === null ? NO_DATA : formatCents(p.prices[fuel]!, spain[fuel]!)),
      },
    ]),
  ];
}
