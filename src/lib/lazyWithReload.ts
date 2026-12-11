import { createElement, lazy, useState, type ComponentType } from "react";

/**
 * Like `React.lazy`, but if the dynamic import fails it triggers a single full
 * page reload. A failed import almost always means a new deploy replaced the
 * hashed chunk referenced by an already-loaded index.html, and reloading pulls
 * the fresh asset graph. A sessionStorage timestamp guards against reload loops
 * when the chunk is genuinely unavailable.
 *
 * Once `load` is done, `Page` renders at once, without suspending.
 */
export function lazyWithReload(factory: () => Promise<{ default: ComponentType }>) {
  let loaded: ComponentType | undefined;

  async function load(): Promise<{ default: ComponentType }> {
    try {
      const module = await factory();
      loaded = module.default;
      return module;
    } catch (err) {
      const KEY = "chunk-reload-ts";
      const last = Number(sessionStorage.getItem(KEY) || 0);
      const now = Date.now();
      if (now - last > 10_000) {
        sessionStorage.setItem(KEY, String(now));
        window.location.reload();
        // Keep Suspense pending while the page reloads.
        return new Promise(() => {});
      }
      throw err;
    }
  }

  const Lazy = lazy(load);

  function Page() {
    const [Component] = useState<ComponentType>(() => loaded ?? Lazy);
    return createElement(Component);
  }

  return { Page, load };
}
