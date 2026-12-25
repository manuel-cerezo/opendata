import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { QueryCache, QueryClient, QueryClientProvider, defaultShouldDehydrateQuery } from "@tanstack/react-query";
import { persistQueryClient } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { routes, type PageHandle } from "./routes";
import { EARTHQUAKES, FUEL_HISTORY, PADRON_MUNICIPALITIES, RESERVOIR_HISTORY, RESERVOIR_SHAPES } from "./lib/queries";
import { startAnalytics, track, trackPageview } from "./lib/analytics";
import "./index.css";

const ONE_DAY = 1000 * 60 * 60 * 24;

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => track("data_failed", { source: query.queryKey[0], message: error.message }),
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      // gcTime must outlast the persisted maxAge so cached entries are restored.
      gcTime: ONE_DAY,
      staleTime: 1000 * 60 * 30,
    },
  },
});

// Persist the query cache to localStorage so reloads/return visits hydrate
// instantly from disk instead of hitting the datos.gob.es API every time.
let cacheStorage: Storage | undefined;
try { cacheStorage = window.localStorage; } catch { /* Storage can be blocked by the browser. */ }
const persister = createSyncStoragePersister({
  storage: cacheStorage,
  key: "opendata-query-cache",
});

startAnalytics();

const router = createBrowserRouter(routes);
router.subscribe((state) => {
  if (state.initialized && state.navigation.state === "idle") trackPageview();
});

async function start() {
  const [, restored] = persistQueryClient({
    queryClient,
    persister,
    maxAge: ONE_DAY,
    // Bump this string to invalidate all persisted caches after a deploy
    // that changes data shapes.
    buster: "v3",
    dehydrateOptions: {
      // ~2,000 points per reservoir would fill localStorage after a few visits.
      shouldDehydrateQuery: (query) =>
        defaultShouldDehydrateQuery(query) &&
        query.queryKey[0] !== RESERVOIR_HISTORY &&
        query.queryKey[0] !== RESERVOIR_SHAPES &&
        query.queryKey[0] !== FUEL_HISTORY &&
        query.queryKey[0] !== PADRON_MUNICIPALITIES &&
        query.queryKey[0] !== EARTHQUAKES,
    },
  });
  await restored;

  const root = document.getElementById("root")!;
  // A prerendered page stays until the app can draw the same thing.
  if ("prerendered" in root.dataset) {
    const handle: PageHandle | undefined = router.state.matches.at(-1)?.route.handle;
    await Promise.allSettled([handle?.loadPage(), handle?.loadData?.(queryClient)]);
    delete root.dataset.prerendered;
  }
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}

start();
