import { useCallback, useSyncExternalStore } from "react";
import { getTheme, themeChangeEvent, toggleTheme } from "@manuel-cerezo/savia/theme";

export type Theme = "light" | "dark";

// `data-theme` on <html> is the single source of truth: Savia's early script sets it
// before the first paint (see vite.config.ts), and its helper changes it, keeps the
// choice under `color-theme` and announces it with `sv:theme-change`. So every
// component using the hook changes at once.
function subscribe(listener: () => void) {
  document.addEventListener(themeChangeEvent, listener);
  return () => document.removeEventListener(themeChangeEvent, listener);
}

/** Reads `data-theme` on <html> and switches it, remembering the choice. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as const);
  const toggle = useCallback(() => {
    toggleTheme();
  }, []);
  return { theme, toggle };
}
