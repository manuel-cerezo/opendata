import { createContext, useContext, useEffect } from "react";

const SITE = "OpenData";
const DEFAULT_TITLE = "El mapa de los datos abiertos de España";
const DEFAULT_DESCRIPTION =
  "El atlas de los datos abiertos de España: embalses, paro, indicadores del INE y el catálogo de datos.gob.es.";

export interface DocumentMeta {
  title: string;
  description: string;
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
 * `noindex` asks search engines to leave it out, until the page leaves.
 */
export function useDocumentMeta(pageTitle: string, description = DEFAULT_DESCRIPTION, { noindex = false } = {}) {
  const title = pageTitle ? `${pageTitle} | ${SITE}` : `${SITE} | ${DEFAULT_TITLE}`;
  useContext(DocumentMetaContext)?.({ title, description });

  useEffect(() => {
    document.title = title;
    upsert("meta", ["name", "description"], ["content", description]);
    upsert("link", ["rel", "canonical"], ["href", window.location.origin + window.location.pathname]);
  }, [title, description]);

  useEffect(() => {
    if (!noindex) return;
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.append(robots);
    return () => robots.remove();
  }, [noindex]);
}
