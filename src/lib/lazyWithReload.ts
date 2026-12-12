import { createElement, lazy, useState, type ComponentType } from "react";

const RELOAD_KEY = "chunk-reload-ts";
/** A second failure within this window means the reload did not help. */
const RELOAD_WINDOW_MS = 10_000;

/**
 * Reloads the page once, unless it was already reloaded for this reason a
 * moment ago. Returns whether it reloads. A sessionStorage timestamp guards
 * against reload loops when a chunk is genuinely unavailable; without storage
 * there is no guard, so it does not reload at all.
 */
export function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    const now = Date.now();
    if (now - last <= RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Runs a dynamic import and, if it fails, reloads the page once. A failed
 * import almost always means a new deploy replaced the hashed chunk referenced
 * by an already-loaded index.html, and reloading pulls the fresh asset graph.
 * While the page reloads the promise stays pending, so Suspense keeps its
 * fallback; if the reload was already tried, the error is thrown.
 */
export async function importWithReload<T>(factory: () => Promise<T>): Promise<T> {
  try {
    return await factory();
  } catch (err) {
    if (reloadOnce()) return new Promise<T>(() => {});
    throw err;
  }
}

/**
 * Like `React.lazy`, but recovers from stale chunks with `importWithReload`.
 * For whole pages; parts of a page use `lazyChart`.
 *
 * Once `load` is done, `Page` renders at once, without suspending.
 */
export function lazyWithReload(factory: () => Promise<{ default: ComponentType }>) {
  let loaded: ComponentType | undefined;

  async function load(): Promise<{ default: ComponentType }> {
    const module = await importWithReload(factory);
    loaded = module.default;
    return module;
  }

  const Lazy = lazy(load);

  function Page() {
    const [Component] = useState<ComponentType>(() => loaded ?? Lazy);
    return createElement(Component);
  }

  return { Page, load };
}
