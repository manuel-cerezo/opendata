// Lectura y validación de los embalses de Ceuta y Melilla del SAIH Guadalquivir. Sin red ni escrituras.
import { JSDOM } from "jsdom";

export const PAGE = "https://www.chguadalquivir.es/saih/CeutaMelilla.aspx";
export const LEGAL = "https://www.chguadalquivir.es/saih/AvisoLegal.aspx";
export const SOURCE = "SAIH Guadalquivir (Confederación Hidrográfica del Guadalquivir)";

/** The three reservoirs of the page, by the name in its caption («E99 Renegado»). */
export const RESERVOIRS = [
  { name: "Renegado", city: "Ceuta" },
  { name: "Infierno", city: "Ceuta" },
  { name: "Las Adelfas", city: "Melilla" },
];

/** The page is served in Latin-1 (the «³» of hm³ is byte 0xB3). */
export const decode = (bytes) => new TextDecoder("windows-1252").decode(bytes);

const clean = (text) => (text ?? "").replace(/\s+/g, " ").trim();

/** «1,645 hm³» → 1.645; «1.234,5 m.s.n.m» → 1234.5; «Sin datos» → null. */
export function number(text) {
  const m = clean(text).match(/^(-?\d{1,3}(?:\.\d{3})*|-?\d+)(?:,(\d+))?(?:\s|$)/);
  if (!m) return null;
  return Number(`${m[1].replace(/\./g, "")}.${m[2] ?? "0"}`);
}

/** «17/12/2026 8:20:37», in the time of mainland Spain, as an ISO date with its offset. */
export function madridTime(text) {
  const m = clean(text).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  const [d, mo, y, h, mi, s] = m.slice(1).map((v) => Number(v ?? 0));
  const local = Date.UTC(y, mo - 1, d, h, mi, s);
  const pad = (n) => String(n).padStart(2, "0");
  for (const offset of [1, 2]) {
    const instant = new Date(local - offset * 3_600_000);
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
      }).formatToParts(instant).map((p) => [p.type, p.value]),
    );
    if (Number(parts.hour) === h && Number(parts.day) === d) {
      return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s)}+0${offset}:00`;
    }
  }
  return null;
}

/** The time of the reading and the table of each reservoir. */
export function readPage(html) {
  const doc = new JSDOM(html).window.document;
  const stamp = clean(doc.querySelector('[id$="Lbltime"]')?.textContent);
  const updated = stamp.startsWith("Actualizados:") ? madridTime(stamp) : null;
  if (!updated) throw new Error("No se encuentra la hora de actualización del SAIH");
  const reservoirs = [];
  for (const table of doc.querySelectorAll('table[id^="ContentPlaceHolder1_"][id$="_tabla"]')) {
    const caption = clean(table.querySelector("caption")?.textContent).match(/^([A-Z]\d{2})\s+(.+)$/);
    const known = caption && RESERVOIRS.find((r) => r.name === caption[2]);
    // The weather stations of the page share the layout: only the reservoirs.
    if (!known) continue;
    const values = {};
    for (const row of table.querySelectorAll("tr")) {
      const cells = [...row.querySelectorAll("td")];
      if (cells.length < 2) continue;
      values[clean(cells[0].textContent)] = cells.at(-1).textContent;
    }
    reservoirs.push({
      code: caption[1],
      name: known.name,
      city: known.city,
      capacity: number(values.Capacidad),
      volume: number(values.Volumen),
      percent: number(values["%"]),
      level: number(values.Nivel),
      maxLevel: number(values.NMN),
    });
  }
  return { updated, reservoirs };
}

export function buildSnapshot(page) {
  return { source: SOURCE, url: PAGE, legalUrl: LEGAL, updated: page.updated, reservoirs: page.reservoirs };
}

/** Why the reading can't be published, or null. */
export function findProblem(snapshot, previous, now = new Date()) {
  const time = Date.parse(snapshot.updated ?? "");
  if (!Number.isFinite(time) || time > now.getTime() + 3_600_000) return "hora de lectura inválida o futura";
  if (previous && time < Date.parse(previous.updated)) return "la lectura es anterior a la ya publicada";
  const names = snapshot.reservoirs.map((r) => r.name);
  if (names.length !== RESERVOIRS.length || RESERVOIRS.some((r) => !names.includes(r.name))) {
    return "faltan embalses o están duplicados";
  }
  for (const r of snapshot.reservoirs) {
    const { capacity, volume, percent } = r;
    if (![capacity, volume, percent].every((v) => typeof v === "number" && Number.isFinite(v))) return `faltan cifras de ${r.name}`;
    if (capacity <= 0 || capacity > 5) return `capacidad inverosímil en ${r.name}`;
    if (volume < 0 || volume > capacity * 1.02 || percent < 0 || percent > 102) return `volumen fuera de rango en ${r.name}`;
    // The percentage of the page must agree with its own volume and capacity.
    if (Math.abs((volume / capacity) * 100 - percent) > 1.5) return `el porcentaje de ${r.name} no cuadra con su volumen`;
    const before = previous?.reservoirs.find((p) => p.name === r.name);
    if (before && Math.abs(before.capacity - capacity) > 0.001) return `ha cambiado la capacidad de ${r.name}`;
    if (before && Math.abs(before.percent - percent) > 40) return `salto inverosímil en ${r.name}`;
  }
  return null;
}

export const serialize = (snapshot) => JSON.stringify(snapshot, null, 2) + "\n";
