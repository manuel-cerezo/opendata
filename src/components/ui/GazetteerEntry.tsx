import type { SourceLink } from "@/data/elections";

/** A line of the index at the end of an atlas: the name, dots and where to find it. */
export function GazetteerEntry({ link }: { link: SourceLink }) {
  return (
    <li className="py-1">
      <a href={link.url} target="_blank" rel="noreferrer" className="group flex items-baseline gap-1.5 hover:text-accent">
        <span className="font-medium underline-offset-4 group-hover:underline">{link.name}</span>
        <span className="min-w-4 flex-1 -translate-y-1 border-b-2 border-dotted border-land-line" aria-hidden="true" />
        <span className="text-sm text-muted">{new URL(link.url).hostname.replace(/^www\./, "")}</span>
      </a>
      {link.description && <p className="text-sm leading-snug text-muted">{link.description}</p>}
    </li>
  );
}
