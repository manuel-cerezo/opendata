import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReservoirSnapshot } from "./api/embalses";
import {
  embalsesFeed,
  escapeXml,
  feedItemText,
  feedItemTitle,
  feedWeeks,
  rfc822,
  type ReservoirArchive,
} from "./embalsesFeed";

const SITE = "https://example.org";

const archive: ReservoirArchive = {
  date: "2026-12-08",
  dates: ["2026-11-17", "2026-11-24", "2026-12-01", "2026-12-08"],
  spain: [56, 57, 58.5, 57.1],
  basins: {
    Tajo: [50, 51, 52, 51.5],
    Segura: [20, 20, 20.2, 20.5],
    "Cuenca Mediterránea Andaluza": [40, 40, 43, 40],
    "Cuencas Internas del País Vasco": [47.6, 52.4, 47.6, 52.4],
  },
  water: {
    spain: [31000, 31947, 32790, 31984],
    basins: {
      Tajo: [5000, 5100, 5200, 5150],
      Segura: [200, 200, 202, 205],
      "Cuenca Mediterránea Andaluza": [40, 40, 43, 40],
      "Cuencas Internas del País Vasco": [10, 11, 10, 11],
    },
  },
  capacity: {
    spain: [55357, 56049, 56049, 56049],
    basins: {
      Tajo: [10000, 10000, 10000, 10000],
      Segura: [1000, 1000, 1000, 1000],
      "Cuenca Mediterránea Andaluza": [100, 100, 100, 100],
      "Cuencas Internas del País Vasco": [21, 21, 21, 21],
    },
  },
};

const snapshot = {
  date: "2026-12-08",
  totals: { capacity: 56049, water: 31984, weekChange: -806, yearAgo: null, fiveYearMean: null, tenYearMean: null },
  history: [],
  reservoirs: [],
} as unknown as ReservoirSnapshot;

const items = (xml: string) => [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
const field = (item: string, name: string) => item.match(new RegExp(`<${name}[^>]*>([^<]*)</${name}>`))?.[1];

describe("feedWeeks", () => {
  it("goes from the newest bulletin back, as many as asked", () => {
    expect(feedWeeks(archive, snapshot, 3).map((w) => w.date)).toEqual(["2026-12-08", "2026-12-01", "2026-11-24"]);
  });

  it("uses source hm³ for every week, despite rounded percentages or changing capacity", () => {
    const [latest, previous] = feedWeeks(archive, snapshot);
    expect(latest).toMatchObject({ percent: 57.1, points: -1.4, hm3: -806 });
    expect(previous).toMatchObject({ points: 1.5, hm3: 843 });
    expect(feedWeeks(archive, snapshot)[2].hm3).toBe(947);
  });

  it("ranks by hm³, ahead of tiny basins with larger percentage swings", () => {
    const [latest] = feedWeeks(archive, snapshot);
    expect(latest.rising).toEqual({ name: "Segura", points: 0.3, hm3: 3 });
    expect(latest.falling).toEqual({ name: "Tajo", points: -0.5, hm3: -50 });
  });

  it("has no change for the first bulletin of the series", () => {
    expect(feedWeeks(archive, snapshot).at(-1)).toMatchObject({ points: null, hm3: null, rising: null, falling: null });
  });
  it("does not estimate missing volumes", () => {
    const missing = structuredClone(archive);
    missing.water.spain[1] = null;
    missing.water.basins.Segura[2] = null;
    const [latest, previous] = feedWeeks(missing, snapshot);
    expect(previous.hm3).toBeNull();
    expect(latest.rising?.name).toBe("Cuencas Internas del País Vasco");
    expect(feedItemText(previous)).toContain("1,5 puntos más que la semana anterior.");
  });
  it("rejects mixed bulletins", () => {
    expect(() => feedWeeks(archive, { ...snapshot, date: "2026-12-01" })).toThrow(/no coincide/);
  });
});

describe("feed texts", () => {
  const [latest, previous] = feedWeeks(archive, snapshot);

  it("says the fill, the change and the movers", () => {
    expect(feedItemTitle(latest)).toBe("8 de diciembre de 2026: los embalses, al 57,1 % (−1,4 puntos)");
    expect(feedItemText(latest)).toBe(
      "El 8 de diciembre de 2026 los embalses de España estaban al 57,1 % de su capacidad: 1,4 puntos menos que la semana anterior (806 hm³ menos)." +
        " La cuenca que más subió fue la del Segura (+3 hm³; +0,3 puntos) y la que más bajó, la del Tajo (−50 hm³; −0,5 puntos)." +
        " Datos provisionales del boletín hidrológico semanal del Ministerio para la Transición Ecológica.",
    );
  });

  it("gives the exact source change without 'unos'", () => {
    expect(feedItemText(previous)).toContain("1,5 puntos más que la semana anterior (843 hm³ más)");
    expect(feedItemText(previous)).not.toContain("unos");
  });

  it("says when nothing rose", () => {
    const text = feedItemText({ ...latest, rising: null });
    expect(text).toContain("Ninguna cuenca subió; la que más bajó fue la del Tajo");
  });
});

describe("escapeXml", () => {
  it("escapes markup and drops characters XML doesn't allow", () => {
    expect(escapeXml(`Ebro & "Duero" <'Tajo'>\u0001`)).toBe("Ebro &amp; &quot;Duero&quot; &lt;&apos;Tajo&apos;&gt;");
  });
});

describe("rfc822", () => {
  it("writes the day of the week and the month in English, in GMT", () => {
    expect(rfc822("2026-12-08")).toBe("Tue, 08 Dec 2026 00:00:00 GMT");
    expect(rfc822("1988-01-05")).toBe("Tue, 05 Jan 1988 00:00:00 GMT");
  });
});

describe("embalsesFeed", () => {
  const xml = embalsesFeed(archive, snapshot, { siteUrl: SITE });

  it("is well-formed XML", () => {
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    expect(doc.getElementsByTagName("parsererror")).toHaveLength(0);
    expect(doc.documentElement.nodeName).toBe("rss");
    expect(doc.documentElement.getAttribute("version")).toBe("2.0");
  });

  it("describes the channel and links to itself", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"')).toBe(true);
    expect(xml).toContain(`<link>${SITE}/embalses</link>`);
    expect(xml).toContain(`<atom:link href="${SITE}/embalses/feed.xml" rel="self" type="application/rss+xml" />`);
    expect(xml).toContain("<lastBuildDate>Tue, 08 Dec 2026 00:00:00 GMT</lastBuildDate>");
  });

  it("has one item per bulletin, the newest first, with a stable guid", () => {
    const all = items(xml);
    expect(all).toHaveLength(4);
    expect(all.map((i) => field(i, "pubDate"))).toEqual([
      "Tue, 08 Dec 2026 00:00:00 GMT",
      "Tue, 01 Dec 2026 00:00:00 GMT",
      "Tue, 24 Nov 2026 00:00:00 GMT",
      "Tue, 17 Nov 2026 00:00:00 GMT",
    ]);
    expect(all[0]).toContain(`<guid isPermaLink="false">${SITE}/embalses#boletin-2026-12-08</guid>`);
    expect(field(all[0], "link")).toBe(`${SITE}/embalses`);
  });

  it("keeps only the last weeks", () => {
    expect(items(embalsesFeed(archive, snapshot, { siteUrl: SITE, count: 2 }))).toHaveLength(2);
  });

  it("escapes the names it writes", () => {
    const odd = { ...archive, basins: { "Ebro & <Segre>": [1, 1, 1, 2] }, water: { ...archive.water, basins: { "Ebro & <Segre>": [1, 1, 1, 2] } } };
    const out = embalsesFeed(odd, snapshot, { siteUrl: SITE });
    expect(out).toContain("la del Ebro &amp; &lt;Segre&gt;");
    expect(out).not.toContain("<Segre>");
  });

  it("keeps the 26 last weeks of the real data", () => {
    const real = JSON.parse(readFileSync("public/data/embalses-historico.json", "utf8"));
    const latest = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));
    const out = embalsesFeed(real, latest, { siteUrl: SITE });
    expect(items(out)).toHaveLength(26);
    expect(field(items(out)[0], "pubDate")).toBe(rfc822(latest.date));
  });
});
