import { Link, Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Header } from "./Header";

export function Layout() {
  // The map fills the window, with no scroll; every other page is a centred column.
  const isMap = useLocation().pathname === "/";

  return (
    <div className={`flex w-full flex-col ${isMap ? "h-dvh min-h-[33rem]" : "min-h-dvh"}`}>
      <Header />
      <main className={isMap ? "flex min-h-0 flex-1 flex-col" : "mx-auto w-full max-w-4xl flex-1 px-5 py-8 md:px-10 md:py-12"}>
        <Outlet />
      </main>
      <footer className={`border-t border-border px-5 ${isMap ? "py-1.5" : "py-6"}`}>
        <p className={`mx-auto text-muted ${isMap ? "text-[11px] leading-snug" : "max-w-4xl text-xs leading-relaxed md:px-5"}`}>
          Datos del MITECO, el INE, el SEPE, el Banco de España, Eurostat, la Comisión Europea, Copernicus, el IGN, AEMET, Red Eléctrica, la DGT, el Ministerio del Interior, la CNMC, el Ministerio de Vivienda y datos.gob.es. Mapa hecho con{" "}
          <a
            href="https://github.com/martgnz/es-atlas"
            target="_blank"
            rel="noreferrer"
            className="sv-link"
          >
            información geográfica del Instituto Geográfico Nacional
          </a>{" "}
          y de Natural Earth.{" "}
          <Link to="/privacidad" className="sv-link">Privacidad y estadísticas</Link>
          {" · "}
          <Link to="/mcp" className="sv-link">Datos para asistentes de IA</Link>
        </p>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
