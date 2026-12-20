/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import { themeScript, themeStorageKey } from "@manuel-cerezo/savia/theme";

/** Until December 2026 the theme was kept under `theme`: move it once to Savia's key. */
const OLD_THEME_KEY = "theme";
const migrateTheme = `try{var o=localStorage.getItem(${JSON.stringify(OLD_THEME_KEY)});if(o==="light"||o==="dark"){if(!localStorage.getItem(${JSON.stringify(themeStorageKey)}))localStorage.setItem(${JSON.stringify(themeStorageKey)},o);localStorage.removeItem(${JSON.stringify(OLD_THEME_KEY)})}}catch(e){}`;

/**
 * Savia's early theme script, inline in the <head> (also of the prerendered pages):
 * it sets data-theme before the first paint, so the page never flashes.
 */
const saviaTheme = {
  name: "savia-theme-script",
  transformIndexHtml: () => [{ tag: "script", children: migrateTheme + themeScript, injectTo: "head" as const }],
};

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss(), saviaTheme],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: isSsrBuild
    ? // src/prerender.tsx, which only runs once, after the main build.
      { target: "node22", outDir: "node_modules/.prerender", copyPublicDir: false }
    : {
        // Savia uses light-dark(): keep lightningcss from turning it into
        // --lightningcss-light/dark variables when it minifies (Savia's browsers).
        cssTarget: ["chrome123", "edge123", "firefox120", "safari17.5"],
        // Split the heavy charting library into its own chunk so the initial
        // bundle stays small and ECharts is only fetched when a chart renders.
        rollupOptions: {
          output: {
            manualChunks: {
              echarts: ["echarts"],
              vendor: ["react", "react-dom", "react-router-dom"],
            },
          },
        },
      },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    css: true,
  },
}));
