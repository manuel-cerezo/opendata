import { useEffect } from "react";
import { initThemeControls } from "@manuel-cerezo/savia/theme";

const ICON = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/**
 * Savia's theme button with an icon (data-sv-theme-toggle="icon"). Its helper
 * listens to the click and writes the label («Tema: claro. Cambiar a oscuro»);
 * theme-icon.css shows the icon of the mode from data-theme, so the prerendered
 * page already has the right one. Each icon shows the action: the moon in light.
 * The neutral name is for the prerendered page, before the helper writes the real one.
 */
export function ThemeToggle() {
  // Savia follows the system's mode while the reader hasn't chosen one.
  useEffect(() => initThemeControls(), []);
  return (
    <button
      type="button"
      data-sv-theme-toggle="icon"
      aria-label="Cambiar el tema"
      title="Cambiar el tema"
      className="sv-btn sv-btn--secondary sv-btn--icon"
    >
      <svg {...ICON} className="sv-btn__icon" data-sv-theme-icon="dark">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg {...ICON} className="sv-btn__icon" data-sv-theme-icon="light">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    </button>
  );
}
