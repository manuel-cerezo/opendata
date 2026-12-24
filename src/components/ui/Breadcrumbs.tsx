import { Link } from "react-router-dom";

interface Props {
  /** The levels above, from the top. */
  trail: { to: string; label: string }[];
  /** The name of this page. */
  current: string;
}

/** Savia's breadcrumbs (sv-breadcrumb): the same path as the BreadcrumbList of the page (see seo.ts). */
export function Breadcrumbs({ trail, current }: Props) {
  return (
    <nav aria-label="Migas de pan" className="sv-breadcrumb">
      <ol className="sv-breadcrumb__list">
        {trail.map(({ to, label }) => (
          <li key={to} className="sv-breadcrumb__item">
            <Link to={to} className="sv-breadcrumb__link">
              {label}
            </Link>
          </li>
        ))}
        <li className="sv-breadcrumb__item">
          <span className="sv-breadcrumb__current" aria-current="page">
            {current}
          </span>
        </li>
      </ol>
    </nav>
  );
}
