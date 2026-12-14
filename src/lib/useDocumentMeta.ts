import { createContext, useContext, useEffect } from "react";
import { MAX_TITLE } from "./pagesSeo";

const SITE = "OpenData";
const DEFAULT_TITLE = "El mapa de los datos abiertos de España";
const DEFAULT_DESCRIPTION =
  "El atlas de los datos abiertos de España: embalses, paro, indicadores del INE y el catálogo de datos.gob.es.";

export interface DocumentMeta {
  title: string;
  description: string;
}

/**
 * «Embalses del Tajo hoy: al 52 % | OpenData». The name of the site goes only
 * while the title stays under 60 characters, where Google cuts it.
 */
export function fullTitle(pageTitle: string): string {
  if (!pageTitle) return `${SITE} | ${DEFAULT_TITLE}`;
  const title = `${pageTitle} | ${SITE}`;
  return title.length < MAX_TITLE ? title : pageTitle;
}

/** Where prerender.tsx receives the title and description of each page. */
export const DocumentMetaContext = createContext<((meta: DocumentMeta) => void) | null>(null);

function upsert(tag: "meta" | "link", [key, name]: [string, string], [attribute, value]: [string, string]) {
  let el = document.head.querySelector(`${tag}[${key}="${name}"]`);
  if (!el) {
    el = document.createElement(tag);
    el.setAttribute(key, name);
    document.head.append(el);
  }
  el.setAttribute(attribute, value);
}

/**
 * Sets the title, the description and the canonical address of the page.
 * `noindex` asks search engines to leave it out, until the page leaves;
 * `canonical`, a path, when another address shows the same.
 */
export function useDocumentMeta(
  pageTitle: string,
  description = DEFAULT_DESCRIPTION,
  { noindex = false, canonical }: { noindex?: boolean; canonical?: string } = {},
) {
  const title = fullTitle(pageTitle);
  useContext(DocumentMetaContext)?.({ title, description });

  useEffect(() => {
    document.title = title;
    upsert("meta", ["name", "description"], ["content", description]);
    upsert("link", ["rel", "canonical"], ["href", window.location.origin + (canonical ?? window.location.pathname)]);
  }, [title, description, canonical]);

  useEffect(() => {
    if (!noindex) return;
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.append(robots);
    return () => robots.remove();
  }, [noindex]);
}
