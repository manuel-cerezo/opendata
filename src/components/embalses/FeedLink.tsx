import { FEED_PATH } from "@/lib/embalsesFeed";

/** The weekly feed written at build time (src/lib/embalsesFeed.ts), for news readers. */
export function FeedLink() {
  return (
    <p className="mt-4 max-w-2xl text-xs leading-relaxed text-muted">
      <a
        href={FEED_PATH}
        type="application/rss+xml"
        className="font-semibold text-foreground underline underline-offset-2 hover:text-accent"
      >
        <svg viewBox="0 0 16 16" className="mr-1.5 inline-block size-3.5 align-[-0.15em]" fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="13" r="2" />
          <path d="M1 6.5a8.5 8.5 0 0 1 8.5 8.5h-2.25A6.25 6.25 0 0 0 1 8.75z" />
          <path d="M1 1.5A13.5 13.5 0 0 1 14.5 15h-2.25A11.25 11.25 0 0 0 1 3.75z" />
        </svg>
        Seguir por RSS
      </a>{" "}
      el boletín de cada semana: copia el enlace en tu lector de noticias.
    </p>
  );
}
