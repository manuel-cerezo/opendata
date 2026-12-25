import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { basinPath, groupByBasin } from "./embalses";
import { linkPreviews } from "./linkPreviews";
import { groupByProvince, provincePath } from "./provincias";
import { SITE_URL, sitemap, structuredData } from "./seo";

const readJson = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const snapshot = readJson("embalses.json");
const airports = readJson("aeropuertos.json");
const earthquakes = readJson("terremotos.json");
const indicators = readJson("indicadores.json");
const balearic = readJson("baleares.json");
const tenerife = readJson("captaciones-tenerife.json");
const fuel = readJson("carburantes.json");

describe("structuredData", () => {
  it("places a reservoir in its basin", () => {
    const [breadcrumb] = structuredData("embalses/alcantara", snapshot);
    expect(breadcrumb).toMatchObject({
      itemListElement: [
        { name: "Embalses de España" },
        { name: "Embalses del Tajo", item: `${SITE_URL}/embalses/cuenca/tajo` },
        { name: "Embalse de Alcántara", item: `${SITE_URL}/embalses/alcantara` },
      ],
    });
  });

  it("places a province under the reservoirs of Spain, with its Dataset", () => {
    const [breadcrumb, dataset] = structuredData("embalses/provincia/cadiz", snapshot) as any[];
    expect(breadcrumb).toMatchObject({
      itemListElement: [
        { name: "Embalses de España", item: `${SITE_URL}/embalses` },
        { name: "Embalses de Cádiz", item: `${SITE_URL}/embalses/provincia/cadiz` },
      ],
    });
    expect(dataset).toMatchObject({
      "@type": "Dataset",
      name: "Nivel de los embalses de Cádiz",
      url: `${SITE_URL}/embalses/provincia/cadiz`,
      dateModified: snapshot.date,
      spatialCoverage: { "@type": "AdministrativeArea", name: "Provincia de Cádiz" },
    });
  });

  it("describes the fuel prices of Spain and places each province under them", () => {
    const [spain] = structuredData("carburantes", snapshot, { fuel }) as any[];
    expect(spain).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/carburantes`,
      dateModified: fuel.date,
      license: "https://creativecommons.org/licenses/by/4.0/",
    });
    const [breadcrumb, dataset] = structuredData("carburantes/cadiz", snapshot, { fuel }) as any[];
    expect(breadcrumb).toMatchObject({
      itemListElement: [
        { item: `${SITE_URL}/carburantes` },
        { name: "Gasolina y diésel en Cádiz", item: `${SITE_URL}/carburantes/cadiz` },
      ],
    });
    expect(dataset).toMatchObject({ name: "Precio de la gasolina y el diésel en Cádiz", spatialCoverage: { name: "Provincia de Cádiz" } });
    expect(structuredData("carburantes/atlantida", snapshot, { fuel })).toEqual([]);
  });

  it("describes the people of the municipalities, and places each province under them", () => {
    const padron = readJson("padron.json");
    const [spain] = structuredData("padron", snapshot, { padron }) as any[];
    expect(spain).toMatchObject({ "@type": "Dataset", url: `${SITE_URL}/padron`, dateModified: padron.updated, creator: { name: "Instituto Nacional de Estadística" } });
    const [breadcrumb, dataset] = structuredData("padron/cadiz", snapshot, { padron }) as any[];
    expect(breadcrumb).toMatchObject({ itemListElement: [{ item: `${SITE_URL}/padron` }, { name: "Población de Cádiz", item: `${SITE_URL}/padron/cadiz` }] });
    expect(dataset.distribution).toEqual([{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE_URL}/data/padron/11.json` }]);
    expect(structuredData("padron/atlantida", snapshot, { padron })).toEqual([]);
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
    const [dataset] = structuredData("embalses", snapshot) as any[];
    expect(dataset).toMatchObject({ "@type": "Dataset", url: `${SITE_URL}/embalses` });
    expect(dataset.distribution).toHaveLength(4);
  });

  it("covers the series since 1988 when it knows them", () => {
    const [spain] = structuredData("embalses", snapshot, { archiveStart: "1988-01-05" }) as any[];
    const [, basin] = structuredData("embalses/cuenca/tajo", snapshot, { archiveStart: "1988-01-05" }) as any[];
    expect(spain.temporalCoverage).toBe(`1988-01-05/${snapshot.date}`);
    expect(basin.temporalCoverage).toBe(`1988-01-05/${snapshot.date}`);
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
      containedInPlace: [{ "@type": "AdministrativeArea", name: "Provincia de Cáceres" }],
    });
  });

  it("names the Dataset of a reservoir as people search it", () => {
    const [, dataset] = structuredData("embalses/castro-de-las-cogotas", snapshot) as [{}, any];
    expect(dataset.name).toBe("Nivel del embalse de Castro de las Cogotas");
    expect(dataset.alternateName).toBe("Nivel del pantano de Castro de las Cogotas o Las Cogotas");
    expect(dataset.keywords).toEqual(expect.arrayContaining(["pantano", "Las Cogotas", "Ávila"]));
  });

  it("points the Dataset of a reservoir to its own series, not to those of the basins", () => {
    const [, dataset] = structuredData("embalses/alcantara", snapshot) as [{}, any];
    const urls = dataset.distribution.map((d: any) => d.contentUrl);
    expect(urls).toContain(`${SITE_URL}/data/embalses.csv`);
    expect(urls.some((url: string) => url.includes("historico"))).toBe(false);
    expect(urls.at(-1)).toContain(`EMBALSE_ID%3D${snapshot.reservoirs.find((r: any) => r.slug === "alcantara").id}`);
    // Each reservoir starts when the Ministry has it: no made-up coverage.
    expect(dataset.temporalCoverage).toBeUndefined();
  });

  it("describes the passengers of the airports on the home page", () => {
    const [, dataset] = structuredData("", snapshot, { airports }) as [{}, any];
    expect(dataset).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/?capa=aeropuertos`,
      dateModified: airports.updated,
      temporalCoverage: airports.month,
      creator: { name: "Eurostat" },
      distribution: { contentUrl: `${SITE_URL}/data/aeropuertos.json` },
    });
  });

  it("describes the recent earthquakes of the IGN on the home page", () => {
    const [, , dataset] = structuredData("", snapshot, { airports, earthquakes }) as [{}, {}, any];
    expect(dataset).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/?capa=terremotos`,
      dateModified: earthquakes.updated,
      creator: { name: "Instituto Geográfico Nacional" },
      isBasedOn: earthquakes.source.url,
      distribution: { contentUrl: `${SITE_URL}/data/terremotos.json` },
    });
  });

  it("describes the series of the INE, the Banco de España and Eurostat", () => {
    const [ine] = structuredData("indicadores", snapshot, { ine: indicators }) as any[];
    expect(ine).toMatchObject({ "@type": "Dataset", url: `${SITE_URL}/indicadores`, creator: { name: "Instituto Nacional de Estadística" } });
    expect(ine.description).toMatch(/^La inflación fue del /);
    expect(ine.variableMeasured).toContain("Tasa de paro");
    const [mortgage] = structuredData("euribor", snapshot, { mortgage: readJson("hipotecas.json") }) as any[];
    expect(mortgage).toMatchObject({ "@type": "Dataset", url: `${SITE_URL}/euribor`, creator: { name: "Banco de España" } });
    expect(mortgage.temporalCoverage).toMatch(/^1999-01\/\d{4}-\d{2}$/);
    const [deaths] = structuredData("defunciones", snapshot, { deaths: readJson("defunciones.json") }) as any[];
    expect(deaths).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/defunciones`,
      creator: { name: "Instituto Nacional de Estadística" },
      distribution: { contentUrl: `${SITE_URL}/data/defunciones.json` },
    });
    expect(deaths.temporalCoverage).toMatch(/^\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}$/);
    const [oil] = structuredData("aceite", snapshot, { oliveOil: readJson("aceite.json") }) as any[];
    expect(oil).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/aceite`,
      creator: { name: "Comisión Europea" },
      license: "https://creativecommons.org/licenses/by/4.0/",
      distribution: { contentUrl: `${SITE_URL}/data/aceite.json` },
    });
    expect(oil.temporalCoverage).toMatch(/^2004-09-27\/\d{4}-\d{2}-\d{2}$/);
    const [broadband] = structuredData("banda-ancha", snapshot, { broadband: readJson("banda-ancha.json") }) as any[];
    expect(broadband).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/banda-ancha`,
      creator: { name: "Comisión Nacional de los Mercados y la Competencia (CNMC)" },
      license: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
      distribution: { contentUrl: `${SITE_URL}/data/banda-ancha.json` },
    });
    expect(broadband.temporalCoverage).toMatch(/^2007-01\/\d{4}-\d{2}$/);
    const [fires] = structuredData("incendios", snapshot, { burnedArea: readJson("incendios.json") }) as any[];
    expect(fires).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/incendios`,
      creator: { name: "EFFIS (Copernicus)" },
      license: "https://creativecommons.org/licenses/by/4.0/",
      distribution: { contentUrl: `${SITE_URL}/data/incendios.json` },
    });
    expect(fires.temporalCoverage).toMatch(/^2006-01-01\/\d{4}-\d{2}-\d{2}$/);
    const [crime] = structuredData("criminalidad", snapshot, { knownCrime: readJson("criminalidad.json") }) as any[];
    expect(crime).toMatchObject({
      "@type": "Dataset",
      url: `${SITE_URL}/criminalidad`,
      creator: { name: "Ministerio del Interior" },
      license: "https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico/avisoLegal.html",
      distribution: { contentUrl: `${SITE_URL}/data/criminalidad.json` },
    });
    expect(crime.temporalCoverage).toMatch(/^2016-01-01\/\d{4}-\d{2}-\d{2}$/);
    const [europe] = structuredData("europa", snapshot) as any[];
    expect(europe).toMatchObject({ "@type": "Dataset", url: `${SITE_URL}/europa`, creator: { name: "Eurostat" } });
  });

  it("describes the reserves of Baleares and the works of Tenerife on their pages", () => {
    const data = { balearic, tenerife };
    const [, baleares] = structuredData("embalses/cuenca/islas-baleares", snapshot, data) as any[];
    expect(baleares).toMatchObject({ "@type": "Dataset", name: "Reservas hídricas de las Islas Baleares", temporalCoverage: balearic.reserves.month });
    const [, works] = structuredData("embalses/cuenca/tenerife", snapshot, data) as any[];
    expect(works).toMatchObject({ "@type": "Dataset", temporalCoverage: "1985/2022", distribution: { contentUrl: `${SITE_URL}/data/captaciones-tenerife.json` } });
    // The other islands have no data of their own.
    expect(structuredData("embalses/cuenca/la-palma", snapshot, data)).toHaveLength(1);
  });

  it("meets what Google asks of a Dataset", () => {
    // https://developers.google.com/search/docs/appearance/structured-data/dataset
    const data = { airports, ine: indicators, balearic, tenerife };
    const paths = ["", "embalses", "embalses/cuenca/tajo", "embalses/provincia/cadiz", "embalses/alcantara", "indicadores", "europa", "embalses/cuenca/islas-baleares", "embalses/cuenca/tenerife"];
    for (const path of paths) {
      const items = structuredData(path, snapshot, data) as any[];
      // What the build writes in the page is valid JSON.
      expect(JSON.parse(JSON.stringify(items)), path).toEqual(items);
      for (const item of items.filter((i) => i["@type"] === "Dataset")) {
        expect(item.name, path).toBeTruthy();
        expect(item.description.length, path).toBeGreaterThanOrEqual(50);
        expect(item.description.length, path).toBeLessThanOrEqual(5000);
        expect(item.url, path).toMatch(new RegExp(`^${SITE_URL}/`));
      }
    }
  });

  it("has nothing to say about the rest", () => {
    expect(structuredData("elecciones", snapshot)).toEqual([]);
    expect(structuredData("privacidad", snapshot)).toEqual([]);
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

  it("lists every reservoir, basin and province, dated with the bulletin", () => {
    const xml = sitemap(linkPreviews(snapshot).map((p) => p.path), snapshot.date);
    for (const r of snapshot.reservoirs) {
      expect(xml, r.slug).toContain(`<loc>${SITE_URL}/embalses/${r.slug}</loc><lastmod>${snapshot.date}</lastmod>`);
    }
    for (const basin of groupByBasin(snapshot.reservoirs)) {
      expect(xml, basin.name).toContain(`<loc>${SITE_URL}${basinPath(basin.name)}</loc><lastmod>${snapshot.date}</lastmod>`);
    }
    for (const province of groupByProvince(snapshot.reservoirs)) {
      expect(xml, province.name).toContain(`<loc>${SITE_URL}${provincePath(province.name)}</loc><lastmod>${snapshot.date}</lastmod>`);
    }
    // The aliases redirect: they aren't pages.
    expect(xml).not.toContain("/embalses/las-cogotas<");
  });

  it("dates the other pages only when the date is known", () => {
    const xml = sitemap(["", "embalses", "indicadores"], "2026-12-08", { "": "2026-12-10" });
    expect(xml).toContain(`<loc>${SITE_URL}/</loc><lastmod>2026-12-10</lastmod>`);
    expect(xml).toContain(`<loc>${SITE_URL}/embalses</loc><lastmod>2026-12-08</lastmod>`);
    expect(xml).toContain(`<loc>${SITE_URL}/indicadores</loc></url>`);
  });
});
