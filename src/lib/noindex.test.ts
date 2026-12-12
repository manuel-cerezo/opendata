import { readFileSync } from "node:fs";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { linkPreviews } from "./linkPreviews";
import { sitemap } from "./seo";
import { useDocumentMeta } from "./useDocumentMeta";

// The records of the catalogue (/datasets/:id) copy datos.gob.es, so they stay
// out of search engines (OD-35).

/** The headers of public/_headers, by the address they apply to. */
function headers(): Map<string, string[]> {
  const rules = new Map<string, string[]>();
  let current: string[] = [];
  for (const line of readFileSync("public/_headers", "utf8").split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    if (/^\s/.test(line)) current.push(line.trim());
    else rules.set(line.trim(), (current = []));
  }
  return rules;
}

/** Whether a Cloudflare Pages rule (with :placeholders and *) covers the path. */
function matches(rule: string, path: string): boolean {
  const pattern = rule
    .split(/(:\w+|\*)/)
    .map((part) => (part === "*" ? ".*" : part.startsWith(":") ? "[^/]+" : part.replace(/[.?+^$()[\]{}|\\]/g, "\\$&")))
    .join("");
  return new RegExp(`^${pattern}$`).test(path);
}

const noindex = (path: string) =>
  [...headers()].some(([rule, values]) => rule.startsWith("/") && matches(rule, path) && values.includes("X-Robots-Tag: noindex"));

describe("the records of the catalogue", () => {
  it("are sent with noindex, and nothing else is", () => {
    expect(noindex("/datasets/l01502973-anuncios-para-jovenes-del-cipaj")).toBe(true);
    expect(noindex("/shell")).toBe(true);
    for (const path of ["/", "/datasets", "/datasets/", "/datos-gob-es", "/embalses", "/embalses/alcantara"]) {
      expect(noindex(path), path).toBe(false);
    }
  });

  it("are the only addresses served with the shell", () => {
    const rewrites = readFileSync("public/_redirects", "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/))
      .filter(([from, to]) => from && !from.startsWith("#") && to === "/shell");
    expect(rewrites.map(([from]) => from)).toEqual(["/datasets/:id"]);
  });

  it("are left out of the sitemap", () => {
    const paths = ["", ...linkPreviews(JSON.parse(readFileSync("public/data/embalses.json", "utf8"))).map((p) => p.path)];
    const xml = sitemap(paths, "2026-12-12");
    expect(xml).toContain("/datasets</loc>");
    expect(xml).not.toMatch(/\/datasets\/[^<]/);
  });

  it("ask for noindex in the page too, until it leaves", () => {
    const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute("content");
    const record = renderHook(() => useDocumentMeta("Conjunto", "Ficha", { noindex: true }));
    expect(robots()).toBe("noindex");
    record.unmount();
    expect(robots()).toBeUndefined();
    renderHook(() => useDocumentMeta("Conjuntos", "Lista"));
    expect(robots()).toBeUndefined();
  });
});
