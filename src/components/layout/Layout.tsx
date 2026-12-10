import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Header } from "./Header";

export function Layout() {
  // The map runs edge to edge; every other page is a centred column.
  const isMap = useLocation().pathname === "/";

  return (
    <div className="flex min-h-dvh w-full flex-col">
      <Header />
      <main className={isMap ? "flex-1" : "mx-auto w-full max-w-4xl flex-1 px-5 py-8 md:px-10 md:py-12"}>
        <Outlet />
      </main>
      <footer className="border-t border-border px-5 py-6">
        <p className="mx-auto max-w-4xl text-xs leading-relaxed text-muted md:px-5">
          Datos del MITECO, el INE, Eurostat y datos.gob.es. Mapa hecho con{" "}
          <a
            href="https://github.com/martgnz/es-atlas"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-accent"
          >
            información geográfica del Instituto Geográfico Nacional
          </a>{" "}
          y de Natural Earth.
        </p>
      </footer>
      <ScrollRestoration />
    </div>
  );
}
