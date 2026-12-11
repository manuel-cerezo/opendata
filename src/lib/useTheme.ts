import { useCallback, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

// The `dark` class on <html> is the single source of truth (index.html sets it
// before first paint), so every component using the hook changes at once.
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getTheme(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function setTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem("theme", theme);
  } catch {
    /* storage may be unavailable (private mode) */
  }
  listeners.forEach((listener) => listener());
}

/** Reads/writes the `dark` class on <html> and persists the choice. */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light" as const);
  const toggle = useCallback(() => setTheme(getTheme() === "dark" ? "light" : "dark"), []);
  return { theme, toggle };
}
