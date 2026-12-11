/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: isSsrBuild
    ? // src/prerender.tsx, which only runs once, after the main build.
      { target: "node22", outDir: "node_modules/.prerender", copyPublicDir: false }
    : {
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
