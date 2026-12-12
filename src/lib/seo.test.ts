import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE_URL, sitemap, structuredData } from "./seo";

const snapshot = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));

describe("structuredData", () => {
  it("places a reservoir in its basin", () => {
    const [breadcrumb] = structuredData("embalses/alcantara", snapshot);
    expect(breadcrumb).toMatchObject({
      itemListElement: [
        { name: "Embalses de España" },
        { name: "Embalses del Tajo", item: `${SITE_URL}/embalses/cuenca/tajo` },
        { name: "Alcántara" },
      ],
    });
  });

  it("places an island under the reservoirs of Spain", () => {
    const [breadcrumb] = structuredData("embalses/cuenca/la-palma", snapshot);
    expect(breadcrumb).toMatchObject({
      itemListElement: [{ name: "Embalses de España" }, { name: "El agua de La Palma", item: `${SITE_URL}/embalses/cuenca/la-palma` }],
    });
  });

  it("names the site on the home page, as Google asks", () => {
    // https://developers.google.com/search/docs/appearance/site-names
    const [site] = structuredData("", snapshot) as { name: string; alternateName: string[]; url: string }[];
    expect(site).toMatchObject({ "@type": "WebSite", name: "OpenData", url: `${SITE_URL}/` });
    // The hostname in lowercase goes last, in case Google doesn't take the name.
    expect(site.alternateName.at(-1)).toBe(new URL(SITE_URL).hostname);
  });

  it("keeps the Dataset of Spain only for /embalses", () => {
    const [dataset] = structuredData("embalses", snapshot);
    expect(dataset).toMatchObject({ "@type": "Dataset", url: `${SITE_URL}/embalses` });
  });

  it("describes the Dataset of a basin", () => {
    const [, dataset] = structuredData("embalses/cuenca/tajo", snapshot) as [{}, any];
    expect(dataset["@type"]).toBe("Dataset");
    expect(dataset.name).toBe("Nivel de los embalses del Tajo");
    expect(dataset.url).toBe(`${SITE_URL}/embalses/cuenca/tajo`);
    expect(dataset.dateModified).toBe(snapshot.date);
    expect(dataset.spatialCoverage).toMatchObject({ "@type": "Place", name: "Tajo" });
    expect(dataset.creator.name).toContain("Ministerio");
    expect(dataset.isBasedOn).toContain("boletin-hidrologico");
    expect(dataset.distribution).toEqual([
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE_URL}/data/embalses.json` },
      { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}/data/embalses.csv` },
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE_URL}/data/embalses-historico.json` },
      { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}/data/embalses-historico.csv` },
    ]);
  });

  it("places the Dataset of a reservoir with its coordinates", () => {
    const [, dataset] = structuredData("embalses/alcantara", snapshot) as [{}, any];
    expect(dataset["@type"]).toBe("Dataset");
    expect(dataset.url).toBe(`${SITE_URL}/embalses/alcantara`);
    expect(dataset.dateModified).toBe(snapshot.date);
    expect(dataset.spatialCoverage).toEqual({
      "@type": "Place",
      name: "Embalse de Alcántara",
      geo: { "@type": "GeoCoordinates", latitude: 39.7301, longitude: -6.8848 },
    });
  });

  it("has nothing to say about the rest", () => {
    expect(structuredData("europa", snapshot)).toEqual([]);
  });
});

describe("sitemap", () => {
  it("leaves out the numbered pages of the teletext, except the rain", () => {
    const xml = sitemap(["", "embalses/teletexto", "embalses/teletexto/201", "embalses/teletexto/888"], "2026-12-08");
    expect(xml.match(/<loc>.*?<\/loc>/g)).toEqual([
      `<loc>${SITE_URL}/</loc>`,
      `<loc>${SITE_URL}/embalses/teletexto</loc>`,
      `<loc>${SITE_URL}/embalses/teletexto/888</loc>`,
    ]);
  });
});
