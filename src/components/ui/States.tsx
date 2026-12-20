import type { ReactNode } from "react";

/** Savia's spinner (sv-spinner), with its label beside it. */
export function Spinner({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="flex justify-center py-12">
      <span className="sv-spinner sv-spinner--labelled" role="status">
        <span className="sv-spinner__label">{label}</span>
      </span>
    </div>
  );
}

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

/** Savia's error of a load (sv-empty--error), with a button to try again. */
export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="sv-empty sv-empty--error sv-empty--center" role="alert">
      <p className="sv-empty__title">Algo no ha salido bien</p>
      <p className="sv-empty__text">{message ?? "No se pudieron cargar los datos desde datos.gob.es."}</p>
      {onRetry && (
        <div className="sv-empty__actions">
          <button type="button" onClick={onRetry} className="sv-btn sv-btn--secondary sv-btn--sm">
            Reintentar
          </button>
        </div>
      )}
    </div>
  );
}

/** Savia's empty state (sv-empty): what is missing and what to do. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="sv-empty sv-empty--center">
      <p className="sv-empty__title">{title}</p>
      {children && <p className="sv-empty__text">{children}</p>}
    </div>
  );
}
