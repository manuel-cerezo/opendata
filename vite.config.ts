/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath, URL } from "node:url";
import { linkPreviews } from "./src/lib/linkPreviews";

const SITE = "https://opendata.manuelcerezo.com";

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Writes a copy of index.html per page with its own preview: crawlers don't run the app. */
function linkPreviewPages(): Plugin {
  return {
    name: "link-previews",
    apply: "build",
    async closeBundle() {
      const html = await readFile("dist/index.html", "utf8");
      const snapshot = JSON.parse(await readFile("public/data/embalses.json", "utf8"));
      for (const { path, title, description, image } of linkPreviews(snapshot)) {
        const tags = {
          'name="description"': description,
          'property="og:url"': `${SITE}/${path}`,
          'property="og:title"': title,
          'property="og:description"': description,
          'property="og:image"': `${SITE}/og/${image}`,
        };
        let page = html.replace(/<title>[^<]*/, () => `<title>${escapeHtml(title)} | OpenData`);
        for (const [attribute, value] of Object.entries(tags)) {
          const tag = new RegExp(`(<meta\\s+${attribute}\\s+content=")[^"]*`);
          if (!tag.test(page)) throw new Error(`A index.html le falta ${attribute}`);
          page = page.replace(tag, (_, start) => start + escapeHtml(value));
        }
        const file = `dist/${path}.html`;
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, page);
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), linkPreviewPages()],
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
