import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { IslandMap } from "@/components/embalses/IslandMap";
import { IslandWaterOrigin } from "@/components/embalses/IslandWaterOrigin";
import { RainSinceOctober } from "@/components/embalses/RainSinceOctober";
import { WeekTemperature } from "@/components/WeekTemperature";
import { AquiferLevels } from "@/components/embalses/AquiferLevels";
import { BalearicReserves } from "@/components/embalses/BalearicReserves";
import { CanaryWaterSupply } from "@/components/embalses/CanaryWaterSupply";
import { CityReservoirs } from "@/components/embalses/CityReservoirs";
import { GranCanariaDams } from "@/components/embalses/GranCanariaDams";
import { WaterScarcity } from "@/components/embalses/WaterScarcity";
import { WaterEmergency } from "@/components/embalses/WaterEmergency";
import { TenerifeWaterWorks } from "@/components/embalses/TenerifeWaterWorks";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { islandDescription } from "@/lib/islandSeo";
import { islandSeoTitle, islandSummary, islandTitle, type IslandGroup, type IslandZone } from "@/lib/islands";
import { GRAN_CANARIA } from "@/lib/granCanaria";
import { balearicReservesQuery, tenerifeWorksQuery, useCityReservoirs, useGranCanariaDams, useRainYear } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

/** Who runs its water, after "El boletín… solo recoge los embalses de la península." */
const MANAGER: Record<IslandGroup, (zone: IslandZone) => string> = {
  canarias: (zone) => `En Canarias, cada isla tiene su propia demarcación hidrográfica, y la ${zone.of} la lleva su Consejo Insular de Aguas.`,
  baleares: () => "Las Islas Baleares tienen su propia demarcación hidrográfica, que lleva el Govern balear.",
  ciudad: (zone) =>
    `${zone.name} tiene su propia demarcación hidrográfica, que planifica la Confederación Hidrográfica del Guadalquivir.`,
};

const RIVERS: Record<IslandGroup, string> = {
  canarias:
    "En Canarias no hay ríos que lleven agua todo el año. Hay barrancos: cauces secos casi siempre, que bajan con fuerza solo cuando llueve mucho.",
  baleares:
    "En Baleares no hay ríos permanentes. Hay torrentes: cauces que pasan secos buena parte del año y solo corren cuando llueve.",
  ciudad: "Tampoco hay ríos permanentes: solo arroyos que corren cuando llueve.",
};

const SOURCES: [title: string, text: string][] = [
  ["Embalses y balsas", "Guardan la lluvia que baja por los cauces y el agua que se bombea desde otros sitios."],
  [
    "Acuíferos y galerías",
    "El agua que se filtra bajo tierra. Se saca con pozos y, en Canarias, también con galerías: túneles que entran en el monte hasta encontrarla.",
  ],
  ["Desaladoras", "Convierten agua de mar en agua para beber. Gastan mucha electricidad, pero no dependen de la lluvia."],
];

/** Page of a river basin district outside the weekly bulletin. */
export function IslandSheet({ zone }: { zone: IslandZone }) {
  // Only the data of this island, already loaded for its sections (routes.tsx).
  const { data: rain } = useRainYear();
  const { data: balearic } = useQuery({ ...balearicReservesQuery, enabled: zone.group === "baleares" });
  const { data: tenerife } = useQuery({ ...tenerifeWorksQuery, enabled: zone.slug === "tenerife" });
  const { data: cities } = useCityReservoirs(zone.group === "ciudad");
  const { data: granCanaria } = useGranCanariaDams(zone.slug === GRAN_CANARIA);
  useDocumentMeta(islandSeoTitle(zone), islandDescription(zone, { rain, balearic, tenerife, cities, granCanaria }));

  return (
    <div>
      <Breadcrumbs trail={[{ to: "/embalses", label: "Todos los embalses" }]} current={zone.name} />
      <div className="mt-4">
        <PageHeader title={islandTitle(zone)} description={islandSummary(zone)} />
      </div>

      <IslandMap zone={zone} />
      <p className="mt-2 text-sm text-muted">
        La línea discontinua es el límite de la demarcación hidrográfica, que incluye una franja de mar.
      </p>

      <Section title="Embalses fuera del boletín semanal">
        <p>
          El boletín hidrológico del Ministerio, del que salen las cifras semanales de esta web, solo recoge los
          embalses de la península. {MANAGER[zone.group](zone)} Por eso sus reservas no cuentan en el total de España,
          que sigue cuadrando con el del Ministerio.
        </p>
      </Section>
      {zone.group === "ciudad" && <CityReservoirs zone={zone} />}
      {zone.slug === GRAN_CANARIA && <GranCanariaDams zone={zone} />}

      <Section title="Sin ríos permanentes">
        <p>{RIVERS[zone.group]}</p>
      </Section>

      <Section title="De dónde sale el agua">
        <IslandWaterOrigin zone={zone} />
        <dl className="mt-5 grid gap-x-8 gap-y-4 border-t border-foreground pt-4 sm:grid-cols-3">
          {SOURCES.map(([title, text]) => (
            <div key={title}>
              <dt className="text-lg font-medium leading-tight text-water-line">{title}</dt>
              <dd className="mt-1 text-[15px] leading-snug text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <CanaryWaterSupply zone={zone} />
      {zone.slug === "tenerife" && <TenerifeWaterWorks zone={zone} />}
      <AquiferLevels zone={zone} />

      {/* Its own figure, never in the one of the mainland. */}
      <RainSinceOctober island={zone} />
      <WeekTemperature basin={zone.name} />
      {zone.group === "baleares" && <BalearicReserves />}
      <WaterEmergency zone={zone} />
      {/* Ceuta and Melilla are districts of the drought report too. */}
      <WaterScarcity island={zone} />

      <Section title="Sus reservas">
        <p>
          Las publica{" "}
          {zone.group === "ciudad" ? "la " : "el "}
          <a href={zone.publisher.url} target="_blank" rel="noreferrer" className="sv-link text-accent">
            {zone.publisher.name}
          </a>
          . Cada organismo las mide a su manera y cada cierto tiempo, así que no se pueden sumar a las del boletín.
        </p>
      </Section>

      <p className="mt-10 max-w-2xl text-xs leading-relaxed text-muted">
        Límites de las demarcaciones hidrográficas:{" "}
        <a
          href="https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/demarcaciones-hidrograficas.html"
          target="_blank"
          rel="noreferrer"
          className="sv-link"
        >
          Ministerio para la Transición Ecológica y el Reto Demográfico
        </a>
        .
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 max-w-2xl text-[17px] leading-relaxed">
      <h2 className="mb-2 text-2xl text-foreground">{title}</h2>
      {children}
    </section>
  );
}
