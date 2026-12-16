import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { DatasetRecord } from "@/components/DatasetRecord";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { GazetteerEntry } from "@/components/ui/GazetteerEntry";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import {
  CIPAJ_CATALOG_URL,
  CIPAJ_ID,
  CIPAJ_LICENSE_URL,
  CIPAJ_LINKS,
  CIPAJ_PATH,
  CIPAJ_TOPICS,
  INFO_JOVEN_URL,
  adsByGroup,
  cipajDescription,
  cipajTitle,
  longDate,
  typeLabel,
  type CipajData,
} from "@/lib/cipaj";
import { cipajQuery } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

/**
 * La ficha del catálogo de los anuncios del CIPAJ, la que llega desde Google
 * («cipaj anuncios», «cipaj empleo»): arriba, los anuncios o, si no hay, dónde
 * buscarlos; debajo, la ficha técnica de datos.gob.es (OD-77).
 */
export default function CipajPage() {
  const { data, isLoading, isError, error, refetch } = useQuery(cipajQuery);
  useDocumentMeta(
    data ? cipajTitle(data) : "Anuncios del CIPAJ Zaragoza (Info Joven)",
    data ? cipajDescription(data) : "Los anuncios para jóvenes del CIPAJ de Zaragoza, desde los datos abiertos del Ayuntamiento.",
    // También se ve en /anuncios-cipaj, el fichero al que public/_redirects lleva esta dirección.
    { canonical: `/${CIPAJ_PATH}` },
  );

  return (
    <div>
      <Link to="/datasets" className="mb-6 inline-flex items-center gap-1 font-semibold text-accent underline underline-offset-3">
        Catálogo de datos abiertos
      </Link>

      <PageHeader
        title="Anuncios del CIPAJ de Zaragoza"
        description={
          <>
            Los anuncios gratuitos para jóvenes del CIPAJ, que ahora se llama Info Joven, tal y como los publica el
            Ayuntamiento de Zaragoza en sus datos abiertos. Esta página no es del CIPAJ ni del Ayuntamiento: para poner o
            responder un anuncio, ve a su web.
          </>
        }
      >
        <a
          href={INFO_JOVEN_URL}
          className="inline-block bg-accent px-4 py-2 font-medium text-light transition-opacity hover:opacity-90 dark:text-dark"
        >
          Ir a Info Joven, la web oficial
        </a>
      </PageHeader>

      {isLoading && <Spinner label="Cargando anuncios…" />}
      {isError && <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />}
      {data && (data.ads.length > 0 ? <Ads data={data} /> : <NoAds data={data} />)}

      <section className="mt-10">
        <h2 className="border-b border-fg pb-1.5 text-2xl text-fg">{data?.ads.length ? "Más en Info Joven" : "Dónde buscar ahora"}</h2>
        <ul className="mt-2 max-w-2xl">
          {CIPAJ_LINKS.map((link) => (
            <GazetteerEntry key={link.url} link={link} />
          ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="border-b border-fg pb-1.5 text-2xl text-fg">Ficha técnica del conjunto de datos</h2>
        <p className="mt-3 mb-6 max-w-2xl text-sm leading-relaxed text-muted">
          Lo publica el Ayuntamiento de Zaragoza en su{" "}
          <a href={CIPAJ_CATALOG_URL} className="text-accent underline underline-offset-2">
            catálogo de datos abiertos
          </a>
          , con sus{" "}
          <a href={CIPAJ_LICENSE_URL} className="text-accent underline underline-offset-2">
            condiciones de uso
          </a>
          , y está también en datos.gob.es. {data && <>Esta página lo consulta cada día; la última vez, el {longDate(data.checked)}. </>}
          No copia los teléfonos ni los correos de los anuncios.
        </p>
        <DatasetRecord id={CIPAJ_ID} heading="h3" />
      </section>
    </div>
  );
}

/** Lo que hay que saber cuando el servicio no trae ningún anuncio. */
function NoAds({ data }: { data: CipajData }) {
  return (
    <Card className="max-w-2xl">
      <h2 className="text-2xl text-fg">Ahora no hay anuncios publicados</h2>
      <p className="mt-3 leading-relaxed text-fg/90">
        El servicio de datos abiertos del Ayuntamiento responde, pero con <strong>0 anuncios</strong> el{" "}
        {longDate(data.checked)}. El canal RSS que enlaza su ficha tampoco funciona, y las antiguas páginas de anuncios
        del CIPAJ llevan a la portada de Info Joven.
      </p>
      <p className="mt-3 leading-relaxed text-fg/90">
        El servicio recogía anuncios de jóvenes de 14 a 30 años de Zaragoza: {CIPAJ_TOPICS}, en oferta y en demanda. Si
        el Ayuntamiento vuelve a publicarlos, saldrán aquí, por tipo y con su fecha.
      </p>
    </Card>
  );
}

/** Los anuncios, por pestañas: empleo, clases particulares, alojamiento… */
function Ads({ data }: { data: CipajData }) {
  const groups = adsByGroup(data);
  const [selected, setSelected] = useState<string>("todos");
  const titles = new Map(data.types.map((t) => [t.id, t.title]));
  const shown = groups.find((g) => g.slug === selected)?.ads ?? data.ads;
  const tabs = [{ slug: "todos", name: "Todos", count: data.ads.length }, ...groups.map((g) => ({ slug: g.slug, name: g.name, count: g.ads.length }))];

  return (
    <section>
      <h2 className="text-2xl text-fg">
        {data.total.toLocaleString("es-ES")} {data.total === 1 ? "anuncio" : "anuncios"} el {longDate(data.checked)}
      </h2>
      {data.total > data.ads.length && <p className="mt-1 text-sm text-muted">Aquí, los {data.ads.length} más recientes.</p>}
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Tipo de anuncio">
        {tabs.map((tab) => (
          <button
            key={tab.slug}
            type="button"
            aria-pressed={selected === tab.slug}
            onClick={() => setSelected(tab.slug)}
            className="border border-border px-3 py-1.5 text-sm font-medium text-fg transition-colors hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-light dark:aria-pressed:text-dark"
          >
            {tab.name} <span className="opacity-70">{tab.count}</span>
          </button>
        ))}
      </div>
      <ul className="mt-5 divide-y divide-border border-y border-border">
        {shown.map((ad) => (
          <li key={ad.id} className="py-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <Badge tone="accent">{typeLabel(titles.get(ad.type) ?? "Varios")}</Badge>
              <time dateTime={ad.date}>{longDate(ad.date)}</time>
            </div>
            <h3 className="mt-2 text-lg text-fg">{ad.title}</h3>
            {ad.text && <p className="mt-1 max-w-2xl leading-relaxed text-fg/90">{ad.text}</p>}
            <a href={INFO_JOVEN_URL} className="mt-1 inline-block text-sm font-medium text-accent underline underline-offset-2">
              Responder en Info Joven
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
