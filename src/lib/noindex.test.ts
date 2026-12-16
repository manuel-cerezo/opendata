import { readFileSync } from "node:fs";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { linkPreviews } from "./linkPreviews";
import { sitemap } from "./seo";
import { useDocumentMeta } from "./useDocumentMeta";

// The records of the catalogue (/datasets/:id) copy datos.gob.es, so they stay
// out of search engines (OD-35).

/** The rules of public/_headers, in order: the address and its headers. */
function headers(): [string, string[]][] {
  const rules: [string, string[]][] = [];
  let current: string[] = [];
  for (const line of readFileSync("public/_headers", "utf8").split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    if (/^\s/.test(line)) current.push(line.trim());
    else rules.push([line.trim(), (current = [])]);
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

/** As Cloudflare applies them: in order, and «! Header» takes away what the rules before added. */
function noindex(path: string): boolean {
  let robots = false;
  for (const [rule, values] of headers()) {
    if (!rule.startsWith("/") || !matches(rule, path)) continue;
    if (values.includes("! X-Robots-Tag")) robots = false;
    if (values.includes("X-Robots-Tag: noindex")) robots = true;
  }
  return robots;
}

const CIPAJ = "/datasets/l01502973-anuncios-para-jovenes-del-cipaj";

describe("the records of the catalogue", () => {
  it("are sent with noindex, and nothing else is", () => {
    expect(noindex("/datasets/l02000099-otro-conjunto")).toBe(true);
    expect(noindex("/shell")).toBe(true);
    // The ads of the CIPAJ have a page of their own (OD-77).
    for (const path of ["/", "/datasets", "/datasets/", "/datos-gob-es", "/embalses", "/embalses/alcantara", CIPAJ, "/anuncios-cipaj"]) {
      expect(noindex(path), path).toBe(false);
    }
  });

  const rewrites = () =>
    readFileSync("public/_redirects", "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim().split(/\s+/))
      .filter(([from, , code]) => from && !from.startsWith("#") && code === "200");

  it("are the only addresses served with the shell", () => {
    expect(rewrites().filter(([, to]) => to === "/shell").map(([from]) => from)).toEqual(["/datasets/:id"]);
  });

  it("but the one of the CIPAJ, served before them with its prerendered page", () => {
    const rules = rewrites().map(([from, to]) => `${from} ${to}`);
    expect(rules.indexOf(`${CIPAJ} /anuncios-cipaj`)).toBeGreaterThan(-1);
    expect(rules.indexOf(`${CIPAJ} /anuncios-cipaj`)).toBeLessThan(rules.indexOf("/datasets/:id /shell"));
  });

  it("are left out of the sitemap, but the one of the CIPAJ", () => {
    const paths = ["", ...linkPreviews(JSON.parse(readFileSync("public/data/embalses.json", "utf8"))).map((p) => p.path)];
    const xml = sitemap(paths, "2026-12-12");
    expect(xml).toContain("/datasets</loc>");
    expect(xml.match(/\/datasets\/[^<]+/g)).toEqual([CIPAJ]);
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
