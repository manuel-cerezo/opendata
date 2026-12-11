import { Suspense, type ComponentType } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { type RouteObject } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { RouteError } from "@/components/RouteError";
import { Spinner } from "@/components/ui/States";
import { lazyWithReload } from "@/lib/lazyWithReload";
import { ineQuery, reservoirsQuery } from "@/lib/queries";

/** What main.tsx needs before replacing a prerendered page. */
export interface PageHandle {
  loadPage: () => Promise<unknown>;
  loadData?: (client: QueryClient) => Promise<unknown>;
}

// Route-level code splitting keeps each page (and its data deps) in its own
// chunk. lazyWithReload recovers from stale chunks after a new deploy.
function page(factory: () => Promise<{ default: ComponentType }>, loadData?: PageHandle["loadData"]) {
  const { Page, load } = lazyWithReload(factory);
  return {
    element: (
      <Suspense fallback={<Spinner />}>
        <Page />
      </Suspense>
    ),
    handle: { loadPage: load, loadData } satisfies PageHandle,
  };
}

const reservoirs = (client: QueryClient) => client.prefetchQuery(reservoirsQuery);
const ine = (client: QueryClient) => client.prefetchQuery(ineQuery);

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, ...page(() => import("@/pages/HomePage"), reservoirs) },
      { path: "embalses", ...page(() => import("@/pages/EmbalsesPage"), reservoirs) },
      { path: "embalses/cuenca/:slug", ...page(() => import("@/pages/CuencaPage"), reservoirs) },
      { path: "embalses/:slug", ...page(() => import("@/pages/EmbalsePage"), reservoirs) },
      { path: "elecciones", ...page(() => import("@/pages/EleccionesPage")) },
      { path: "privacidad", ...page(() => import("@/pages/PrivacyPage")) },
      { path: "catalogo", ...page(() => import("@/pages/CatalogoPage")) },
      { path: "datos-gob-es", ...page(() => import("@/pages/DataGobPage")) },
      { path: "indicadores", ...page(() => import("@/pages/IndicadoresPage"), ine) },
      { path: "europa", ...page(() => import("@/pages/EuropaPage")) },
      { path: "datasets", ...page(() => import("@/pages/DatasetsPage")) },
      { path: "datasets/:id", ...page(() => import("@/pages/DatasetDetailPage")) },
      { path: "*", ...page(() => import("@/pages/NotFoundPage")) },
    ],
  },
  // Full screen: outside the layout.
  {
    path: "embalses/teletexto/:page?",
    ...page(() => import("@/pages/TeletextoPage")),
    errorElement: <RouteError />,
  },
];
