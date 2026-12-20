import type { IslandZone } from "@/lib/islands";
import { WATER_EMERGENCIES, isWaterEmergencyActive, longDate, todayIso } from "@/lib/waterEmergency";

const LINK = "text-accent underline underline-offset-2";
const MONTHS = ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];

/** Water emergency of an island, worked out against today's date so the text never goes stale. */
export function WaterEmergency({ zone, today = todayIso() }: { zone: IslandZone; today?: string }) {
  const emergency = WATER_EMERGENCIES[zone.slug];
  if (!emergency) return null;
  const { declared, untilText, extension, closure, source } = emergency;
  const active = isWaterEmergencyActive(emergency, today);
  const agreement = (
    <a href={extension.url} target="_blank" rel="noreferrer" className={LINK}>
      el acuerdo del {longDate(extension.date)}
    </a>
  );

  return (
    <section className="mt-10 max-w-2xl text-[17px] leading-relaxed">
      <h2 className="mb-2 text-2xl text-foreground">Emergencia hídrica</h2>
      {active ? (
        <p>
          {zone.name} está en emergencia hídrica desde el {longDate(declared)}. Según {agreement}, la Junta General del
          Consejo Insular de Aguas la prorrogó {MONTHS[extension.months]} meses más, hasta {untilText}.
        </p>
      ) : (
        <p>
          {zone.name} estuvo en emergencia hídrica desde el {longDate(declared)} hasta {untilText}. La última prórroga, de{" "}
          {MONTHS[extension.months]} meses, la acordó la Junta General del Consejo Insular de Aguas el{" "}
          <a href={extension.url} target="_blank" rel="noreferrer" className={LINK}>
            {longDate(extension.date)}
          </a>
          .
          {closure && (
            <>
              {" "}El {closure.by}{" "}
              <a href={closure.url} target="_blank" rel="noreferrer" className={LINK}>
                la dio por terminada
              </a>{" "}
              el {longDate(closure.date)}, sin más prórrogas.
            </>
          )}
        </p>
      )}
      <p className="mt-2 text-muted">
        {active ? "La declaración permite" : "Mientras duró, la declaración permitió"} hacer por la vía de emergencia obras
        para tener más agua, como desaladoras, depuradoras o pozos.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente: {source}, anuncio en el {extension.bulletin}
        {closure && <>, y {closure.by}, nota del {longDate(closure.date)}</>}.
      </p>
    </section>
  );
}
