import { useEffect } from "react";
import { initThemeControls } from "@manuel-cerezo/savia/theme";
import { useTheme } from "@/lib/useTheme";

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

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  // Savia follows the system's mode while the reader hasn't chosen one.
  useEffect(() => initThemeControls(), []);
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Tema oscuro"
      aria-pressed={theme === "dark"}
      title="Tema oscuro"
      className="sv-btn sv-btn--secondary sv-btn--icon"
    >
      {/* The icon follows data-theme in CSS, so the prerendered page shows the right one. */}
      <svg {...ICON} className="sv-btn__icon hidden dark:block">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg {...ICON} className="sv-btn__icon dark:hidden">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    </button>
  );
}
