import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { track } from "@/lib/analytics";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function NotFoundPage() {
  useDocumentMeta("Página no encontrada");
  const { pathname } = useLocation();
  useEffect(() => track("page_not_found", { path: pathname }), [pathname]);
  return (
    <div>
      <PageHeader
        title="Página no encontrada"
        description="La página que buscas no existe o se ha movido."
      >
        <Link to="/" className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-light transition-opacity hover:opacity-90 dark:text-dark">
          Volver al inicio
        </Link>
      </PageHeader>
    </div>
  );
}
