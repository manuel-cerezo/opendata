import type { IslandZone } from "@/lib/islands";

const CANARY_PLANS = "https://www.gobiernodecanarias.org/aguas/materias/planificacion/hidrologica/";
const SITA = "https://www3.gobiernodecanarias.org/aplicaciones/sitaterritorio/cliente/descarga.xhtml?t=8f7a03af-d554-45e0-b230-982ebe0902f1&d=";
const BOE = "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-3511";
const LINK = "underline underline-offset-2 hover:text-accent";

interface Reference {
  document: string;
  url: string;
  period: string;
  detail: string;
  decree: string;
  decreeUrl: string;
}

/** Editorial references to approved plans, not a series of current water reserves.
 * No shares are published without corroboration by independent documents.
 * Page numbers refer to the printed page in the plan's memory, not the PDF viewer.
 */
const REFERENCES: Partial<Record<string, Reference>> = {
  "lanzarote": {
    document: "Plan Hidrológico de Lanzarote",
    url: `${SITA}93b8296d-9773-4b02-9e44-9e5e588890dd`,
    period: "2021-2027",
    detail: "Memoria, apartados 3.5.1.1.1.5 y 3.5.1.1.2, pp. 249-253. Referencia del balance: 2019.",
    decree: "Decreto 110/2024, de 31 de julio",
    decreeUrl: "https://sede.gobiernodecanarias.org/boc/boc-a-2024-155-2505.pdf",
  },
  "fuerteventura": {
    document: "Plan Hidrológico de Fuerteventura",
    url: `${SITA}b88417a7-2394-4f17-bdff-241088ae2886`,
    period: "2021-2027",
    detail: "Memoria, apartado 3.5.1.1, pp. 294-300. Datos de referencia: 2019; información parcial sobre captaciones y producción privada.",
    decree: "Decreto 139/2024, de 16 de septiembre",
    decreeUrl: "https://sede.gobiernodecanarias.org/boc/boc-a-2024-190-3042.pdf",
  },
  "el-hierro": {
    document: "Plan Hidrológico de El Hierro",
    url: "https://www.gobiernodecanarias.org/aguas/descargas/sita/ES127-PHIEH%203ciclo%20Memoria%20dil%20copiado.pdf",
    period: "2021-2027",
    detail: "Memoria, apartado 3.5.1.1, pp. 214-218, y tabla 146, p. 231. Estimación de usos de 2019.",
    decree: "Decreto 86/2023, de 25 de mayo",
    decreeUrl: "https://sede.gobiernodecanarias.org/boc/boc-a-2023-112-1897.pdf",
  },
  "la-gomera": {
    document: "Plan Hidrológico de La Gomera",
    url: "https://www.gobiernodecanarias.org/aguas/descargas/sita/5f8ce615-e891-42be-b1f6-b207206e82a4/6acdf20c-b086-44db-9f0c-687bb0235680.pdf",
    period: "2021-2027",
    detail: "Memoria, apartado 8.1, pp. 398-401. Datos de 2019: se distinguen el abastecimiento urbano, el riego y los usos turísticos propios.",
    decree: "Decreto 102/2023, de 15 de junio",
    decreeUrl: "https://sede.gobiernodecanarias.org/boc/boc-a-2023-122-2035.pdf",
  },
  "tenerife": {
    document: "Plan Hidrológico de Tenerife",
    url: `${SITA}07a1eb9a-6d04-484c-a72c-95d99ed1bc98`,
    period: "2021-2027",
    detail: "Memoria, capítulo 3.6.5, bloques de captación, producción industrial y almacenamiento. Descripción del sistema en el plan aprobado en 2023.",
    decree: "Decreto 372/2023, de 18 de septiembre",
    decreeUrl: "https://sede.gobiernodecanarias.org/boc/boc-a-2023-191-3191.pdf",
  },
  "la-palma": {
    document: "Plan Hidrológico de La Palma",
    url: `${SITA}d4b4d7fd-eb0f-44d3-9bdf-fac5bb5a0645`,
    period: "2021-2027",
    detail: "Memoria, apartado 3.4.1.1.2, pp. 235-236. Datos de 2022, posteriores a la erupción. La descarga incluye los anexos y ocupa unos 371 MB.",
    decree: "Decreto 6/2025, de 17 de febrero",
    decreeUrl: "https://sede.gobiernodecanarias.org/boc/boc-a-2025-038-719.pdf",
  },
  "ceuta": {
    document: "Plan Hidrológico de Ceuta",
    url: "https://www.chguadalquivir.es/documents/10182/2564324/PHCeuta_Memoria.pdf/2d07aa63-b82d-1139-2664-ee394a1636df",
    period: "2022-2027",
    detail: "Confederación Hidrográfica del Guadalquivir. Memoria, apartado 2.2.2, pp. 33-35, y capítulo 3.7. Descripción del sistema en el plan aprobado en 2023.",
    decree: "Real Decreto 35/2023, de 24 de enero",
    decreeUrl: BOE,
  },
  "melilla": {
    document: "Plan Hidrológico de Melilla",
    url: "https://www.chguadalquivir.es/documents/10182/2565404/PHMelilla_Memoria.pdf/6c81659d-04ae-45df-b84a-558638c008ee",
    period: "2022-2027",
    detail: "Confederación Hidrográfica del Guadalquivir. Memoria, apartado 2.2.4, p. 39, y capítulo 10, p. 84. Descripción del sistema en el plan aprobado en 2023.",
    decree: "Real Decreto 35/2023, de 24 de enero",
    decreeUrl: BOE,
  },
};

/** The explanation and its dated primary source are also rendered into static HTML. */
export function IslandWaterOrigin({ zone }: { zone: IslandZone }) {
  const source = REFERENCES[zone.slug];
  return (
    <>
      <p>{zone.water}</p>
      {source && (
        <div className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
          <p>
            Fuente:{" "}
            <a href={source.url} target="_blank" rel="noreferrer" className={LINK}>
              {source.document}
            </a>{" "}
            ({source.period}). {source.detail} Aprobado por el{" "}
            <a href={source.decreeUrl} target="_blank" rel="noreferrer" className={LINK}>
              {source.decree}
            </a>.
          </p>
          <p>
            Es una referencia del origen del agua, no una lectura de las reservas de hoy.
            {zone.group === "canarias" && <> Documentación oficial en el{" "}
              <a href={CANARY_PLANS} target="_blank" rel="noreferrer" className={LINK}>
                Gobierno de Canarias
              </a>.</>}
          </p>
        </div>
      )}
    </>
  );
}
