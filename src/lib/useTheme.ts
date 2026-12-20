import { useSyncExternalStore } from "react";
import { getTheme, themeChangeEvent } from "@manuel-cerezo/savia/theme";

export type Theme = "light" | "dark";

// `data-theme` on <html> is the single source of truth: Savia's early script sets it
// before the first paint (see vite.config.ts), and its theme button changes it, keeps
// the choice under `color-theme` and announces it with `sv:theme-change`. The charts
// read it to paint their canvas again in the new colours.
function subscribe(listener: () => void) {
  document.addEventListener(themeChangeEvent, listener);
  return () => document.removeEventListener(themeChangeEvent, listener);
}

/** The mode on <html>, which changes with the theme button. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as const);
  return { theme };
}
