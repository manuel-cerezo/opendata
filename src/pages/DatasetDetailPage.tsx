import { Link, useParams } from "react-router-dom";
import { DatasetRecord } from "@/components/DatasetRecord";
import { useDataset } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function DatasetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data } = useDataset(id);
  useDocumentMeta(
    data?.title ?? "Conjunto de datos",
    data?.description?.slice(0, 200) || "Detalle de un conjunto de datos del catálogo de datos.gob.es.",
    // Copies datos.gob.es; public/_headers says the same (OD-35).
    { noindex: true },
  );

  return (
    <div>
      <Link to="/datasets" className="mb-6 inline-flex items-center gap-1 font-semibold text-accent underline underline-offset-3">
        Volver a conjuntos
      </Link>
      <DatasetRecord id={id} />
    </div>
  );
}
