import { useEffect } from "react";
import { track } from "./analytics";

/** Counts a search once the visitor stops typing. */
export function useTrackSearch(event: string, text: string, results: number | undefined) {
  const query = text.trim().toLowerCase().slice(0, 60);
  useEffect(() => {
    if (query.length < 2 || results === undefined) return;
    const id = window.setTimeout(() => track(event, { query, results }), 1500);
    return () => window.clearTimeout(id);
  }, [event, query, results]);
}
