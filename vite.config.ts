/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, URL } from "node:url";

const SITE = "https://opendata.manuelcerezo.com";

/** Pages whose link preview isn't the one in index.html. */
const PREVIEWS = [
  {
    path: "embalses/teletexto",
    title: "Los embalses de España, en el teletexto",
    description: "Cuánta agua queda, página a página y como en la tele de toda la vida. Empieza por la 200.",
    image: "/og/teletexto.png",
  },
];

/** Writes a copy of index.html per preview: crawlers don't run the app. */
function linkPreviews(): Plugin {
  return {
    name: "link-previews",
    apply: "build",
    async closeBundle() {
      const html = await readFile("dist/index.html", "utf8");
      for (const { path, title, description, image } of PREVIEWS) {
        const tags = { "og:url": `${SITE}/${path}`, "og:title": title, "og:description": description, "og:image": SITE + image };
        const page = Object.entries(tags).reduce(
          (text, [key, value]) => text.replace(new RegExp(`(property="${key}"\\s+content=")[^"]*`), `$1${value}`),
          html,
        );
        const file = `dist/${path}.html`;
        await mkdir(file.slice(0, file.lastIndexOf("/")), { recursive: true });
        await writeFile(file, page);
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), linkPreviews()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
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
});
