import { PageHeader } from "@/components/ui/PageHeader";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function PrivacyPage() {
  useDocumentMeta("Privacidad y estadísticas", "Cómo mide OpenData las visitas y cómo excluir tu navegador de las estadísticas.");
  return (
    <div>
      <PageHeader title="Privacidad y estadísticas" description="Qué se mide cuando visitas OpenData y cómo dejar de participar." />
      <div className="space-y-7 text-sm leading-relaxed">
        <section>
          <h2 className="mb-2 text-2xl">Qué medimos</h2>
          <p>Este proyecto de Manuel Cerezo usa PostHog en su región europea para conocer las páginas visitadas,
            la procedencia de las visitas, el dispositivo, las búsquedas, las interacciones con el mapa y el teletexto,
            los errores y la velocidad de carga. No hay cuentas de usuario, perfiles personales ni grabaciones de sesiones.</p>
        </section>
        <section>
          <h2 className="mb-2 text-2xl">Cookies y almacenamiento</h2>
          <p>La analítica funciona en el modo sin cookies de PostHog y no guarda un identificador permanente en tu navegador.
            Esto no significa que las peticiones sean anónimas: al conectarse a un servicio, este recibe datos técnicos
            como la dirección IP y el navegador. El modo sin cookies utiliza identificadores temporales para estimar visitantes;
            esos números no son un censo exacto de personas.</p>
          <p className="mt-3">La web también usa el almacenamiento local para recordar el tema, guardar datos públicos en caché
            y conservar tu decisión de excluir este navegador de las estadísticas. Cloudflare sirve la web y facilita el código
            del país; la analítica no incorpora los demás campos de ese diagnóstico.</p>
        </section>
        <section>
          <h2 className="mb-2 text-2xl">Excluir este navegador</h2>
          <p>Puedes dejar de enviar estadísticas desde este navegador. La preferencia se conserva en este dispositivo;
            si borras sus datos, tendrás que volver a elegirla. Si el almacenamiento está bloqueado, solo se aplica a la carga con «no-contar».</p>
          <a href="/privacidad?no-contar" className="mt-3 inline-block bg-accent px-4 py-2 font-medium text-light dark:text-dark">
            No contar mis visitas
          </a>
          <p className="mt-3">Para volver a participar, elimina la entrada «no-contar» del almacenamiento local de este sitio.</p>
        </section>
        <section>
          <h2 className="mb-2 text-2xl">Más información</h2>
          <p>Consulta las políticas de <a href="https://posthog.com/privacy" className="underline">PostHog</a> y{" "}
            <a href="https://www.cloudflare.com/privacypolicy/" className="underline">Cloudflare</a>. Para contactar con el responsable
            del proyecto, visita <a href="https://manuelcerezo.com/" className="underline">manuelcerezo.com</a>.</p>
        </section>
      </div>
    </div>
  );
}
