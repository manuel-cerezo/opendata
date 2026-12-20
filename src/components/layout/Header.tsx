import { Link, useLocation } from "react-router-dom";
import { RefreshButton } from "./RefreshButton";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { to: "/", label: "Mapa" },
  { to: "/embalses", label: "Embalses" },
  { to: "/carburantes", label: "Carburantes" },
  { to: "/electricidad", label: "Electricidad" },
  { to: "/paro", label: "Paro" },
  { to: "/trafico", label: "Tráfico" },
  { to: "/indicadores", label: "Indicadores" },
  { to: "/elecciones", label: "Elecciones" },
  { to: "/catalogo", label: "Catálogo" },
];

/** Pages inside the catalogue section, shown in a second row. */
const CATALOG_NAV = [
  { to: "/catalogo", label: "Portada" },
  { to: "/datasets", label: "Conjuntos" },
  { to: "/datos-gob-es", label: "Análisis" },
  { to: "/europa", label: "Europa" },
];

const isWithin = (pathname: string, to: string) => pathname === to || pathname.startsWith(`${to}/`);

export function Header() {
  const { pathname } = useLocation();
  const inCatalog = CATALOG_NAV.some((item) => isWithin(pathname, item.to));
  const isCurrent = (to: string) =>
    to === "/catalogo" ? inCatalog : to === "/" ? pathname === "/" : isWithin(pathname, to);

  return (
    <header>
      <div className="flex flex-wrap items-center gap-x-6 border-b border-foreground px-5 md:h-14 md:flex-nowrap">
        <Link to="/" className="flex items-center gap-2.5 py-3 text-[22px] font-medium leading-none tracking-heading text-foreground">
          <img src="/favicon.svg" alt="" width="24" height="24" />
          OpenData
        </Link>
        {/* Savia's tabs (sv-tabs), flush: the rule is the header's. On wide screens they
            take its whole height, so the line of the current page sits on that rule. */}
        <nav
          aria-label="Principal"
          className="sv-tabs sv-tabs--flush order-last -mx-5 w-screen max-w-none justify-between gap-x-3 px-5 md:order-none md:mx-0 md:ml-auto md:w-auto md:gap-x-6 md:self-stretch md:px-0"
        >
          {NAV.map((item) => (
            <NavItem key={item.to} {...item} current={isCurrent(item.to)} />
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <RefreshButton />
          <ThemeToggle />
        </div>
      </div>

      {inCatalog && (
        <nav aria-label="Catálogo" className="sv-tabs gap-x-5 px-5 md:justify-end">
          {CATALOG_NAV.map((item) => (
            <NavItem key={item.to} {...item} current={isWithin(pathname, item.to)} />
          ))}
        </nav>
      )}
    </header>
  );
}

function NavItem({ to, label, current }: { to: string; label: string; current: boolean }) {
  return (
    <Link to={to} aria-current={current ? "page" : undefined} className="sv-tabs__tab">
      {label}
    </Link>
  );
}
