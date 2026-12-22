import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function PrivacyPage() {
  useDocumentMeta("Privacidad y estadísticas", "Cómo mide OpenData las visitas y qué datos utiliza para sus estadísticas.");
  return (
    <div>
      <PageHeader title="Privacidad y estadísticas" description="Qué se mide cuando visitas OpenData y cómo se utilizan esos datos." />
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
          <p className="mt-3">La web también usa el almacenamiento local para recordar preferencias y guardar datos públicos en caché.
            Cloudflare sirve la web y facilita el código
            del país; la analítica no incorpora los demás campos de ese diagnóstico. Las tipografías se sirven
            desde la propia web: abrir una página no hace ninguna petición a Google Fonts.</p>
        </section>
        <section>
          <h2 className="mb-2 text-2xl">Servidor para asistentes de IA</h2>
          <p>El <Link to="/mcp" className="underline">servidor MCP</Link> no lleva analítica y no guarda lo que se le pregunta ni
            la dirección IP de quien pregunta: solo la usa un momento para limitar el número de consultas. Cloudflare, que lo aloja, recibe la petición
            y cuenta cuántas hay en total.</p>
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
