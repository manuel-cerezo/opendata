import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { MCP_NAME, MCP_REQUESTS_PER_MINUTE, MCP_TOOLS, MCP_URL } from "@/lib/mcp";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const LINK = "underline underline-offset-2 hover:text-accent";

const QUESTIONS = [
  "¿Cómo están los embalses del Guadalquivir frente a hace un año?",
  "¿Dónde es más barata la gasolina en la provincia de Cádiz?",
  "¿Cuánto ha bajado el paro en Asturias en el último año?",
  "¿Ha llovido más o menos de lo normal en la cuenca del Ebro?",
];

// `url` is the key of Cursor and Codex; VS Code wants the type too.
const CURSOR = JSON.stringify({ mcpServers: { [MCP_NAME]: { url: MCP_URL } } }, null, 2);
const VS_CODE = JSON.stringify({ mcpServers: { [MCP_NAME]: { type: "http", url: MCP_URL } } }, null, 2);

/** How to connect to the public MCP server (OD-78): the Worker of mcp/. */
export default function McpPage() {
  useDocumentMeta(
    "Datos de España para asistentes de IA (MCP)",
    "Conecta Claude, ChatGPT, Cursor o VS Code a los datos abiertos de España: embalses, carburantes, paro y más. Gratis, sin clave ni cuenta.",
  );
  return (
    <div>
      <PageHeader
        title="Datos para asistentes de IA"
        description="Conecta Claude, ChatGPT u otro asistente a los datos de esta web y pregúntale con tus palabras. Es gratis y no pide clave ni cuenta."
      />
      <div className="space-y-12 leading-relaxed">
        <section>
          <p className="max-w-2xl">
            El asistente consulta los mismos datos oficiales que ves aquí y responde con la cifra, su fuente y su fecha. Funciona con
            cualquier programa que admita servidores MCP, un estándar para conectar asistentes con otros servicios. Esta es la dirección:
          </p>
          <Code title="Dirección del servidor" code={MCP_URL} className="mt-4" />
          <h2 className="mt-8 text-2xl text-foreground">Qué puedes preguntar</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5">
            {QUESTIONS.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl text-foreground">Cómo conectarlo</h2>
          <p className="mt-2 max-w-2xl text-muted">
            Los menús cambian a menudo. Si no los encuentras así, mira la guía de cada programa. Comprobado en diciembre de 2026.
          </p>

          <Client name="Claude, en la web y en el ordenador" guide="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Abre <b>Customize</b> y entra en <b>Connectors</b>.</li>
              <li>Pulsa <b>+ Add</b> y elige <b>Add custom connector</b>.</li>
              <li>Pega la dirección y pulsa <b>Continue</b>.</li>
              <li>En <b>Sign-in method</b>, elige <b>No sign-in</b> y pulsa <b>Add</b>.</li>
              <li>En cada conversación, actívalo con el botón <b>+</b>, en <b>Connectors</b>.</li>
            </ol>
            <p className="mt-2 text-muted">
              Con la cuenta gratuita solo puedes tener un conector propio. En Team y Enterprise lo añade antes un propietario de la organización.
            </p>
          </Client>

          <Client name="ChatGPT, en la web" guide="https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta">
            <ol className="list-decimal space-y-1 pl-5">
              <li>En <b>Plugins</b>, pulsa el botón de añadir y elige <b>Add custom MCP server</b>.</li>
              <li>Ponle un nombre, pega la dirección en <b>Connection</b> y deja la autenticación en ninguna.</li>
              <li>Acepta el aviso y pulsa <b>Create as a plugin</b>.</li>
              <li>En la conversación, escribe <b>@</b> y elígelo.</li>
            </ol>
            <p className="mt-2 text-muted">
              La guía de OpenAI lo describe para Business, Enterprise y Edu, donde puede tener que activarlo un administrador. En otros planes puede no aparecer.
            </p>
          </Client>

          <Client name="Claude Code" guide="https://code.claude.com/docs/en/mcp">
            <Code title="Terminal" code={`claude mcp add --transport http ${MCP_NAME} ${MCP_URL}`} />
          </Client>

          <Client name="Codex" guide="https://learn.chatgpt.com/docs/extend/mcp">
            <Code title="Terminal" code={`codex mcp add ${MCP_NAME} --url ${MCP_URL}`} />
          </Client>

          <Client name="Cursor" guide="https://cursor.com/docs/mcp">
            <p className="mb-3">Añádelo a este fichero de tu carpeta personal, o a <code className="sv-inline-code">.cursor/mcp.json</code> en un proyecto:</p>
            <Code title="~/.cursor/mcp.json" code={CURSOR} />
          </Client>

          <Client name="VS Code" guide="https://code.visualstudio.com/docs/agents/reference/mcp-configuration">
            <p className="mb-3">Añádelo a este fichero, en la carpeta del proyecto:</p>
            <Code title=".mcp.json" code={VS_CODE} />
          </Client>
        </section>

        <section>
          <h2 className="text-2xl text-foreground">Qué datos hay</h2>
          <p className="mt-2 max-w-2xl">El asistente elige solo la herramienta que necesita. Estas son todas, y solo leen: no pueden cambiar nada.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="sv-table">
              <thead>
                <tr>
                  <th scope="col">Herramienta</th>
                  <th scope="col">Qué da</th>
                </tr>
              </thead>
              <tbody>
                {MCP_TOOLS.map(({ name, about }) => (
                  <tr key={name}>
                    <th scope="row" className="whitespace-nowrap align-top font-normal"><code className="sv-inline-code">{name}</code></th>
                    <td>{about}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-2xl">
            Quedan fuera la <Link to="/electricidad" className={LINK}>electricidad</Link> y el <Link to="/euribor" className={LINK}>Euríbor</Link>,
            que puedes ver en esta web: las condiciones de sus fuentes no dejan claro que se puedan ofrecer así. El valor tasado de la{" "}
            <Link to="/vivienda" className={LINK}>vivienda</Link> todavía no está.
          </p>
        </section>

        <section>
          <h2 className="text-2xl text-foreground">Antes de usar una cifra</h2>
          <ul className="mt-3 max-w-2xl list-disc space-y-2 pl-5">
            <li><b>No son datos en directo.</b> Cada respuesta dice de qué fecha es el dato. Los terremotos son de una copia que puede tener días o semanas: no valen para avisos ni emergencias.</li>
            <li><b>Muchos son provisionales</b>, como los de los embalses o los del tráfico, y su organismo puede corregirlos.</li>
            <li><b>Cita la fuente.</b> Cada respuesta trae el organismo, la licencia y el texto para citarlo. Los organismos no participan en este servicio ni lo respaldan.</li>
            <li><b>El asistente puede equivocarse</b> al leer o al explicar un dato. Si es importante, compruébalo en la página que enlaza.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl text-foreground">Límites y privacidad</h2>
          <p className="mt-2 max-w-2xl">
            Puedes hacer unas {MCP_REQUESTS_PER_MINUTE} consultas por minuto, y no más de 10 en 10 segundos. Si te pasas, espera un minuto. Es un servicio gratuito de un proyecto personal: puede cambiar o
            dejar de funcionar.
          </p>
          <p className="mt-3 max-w-2xl">
            El servidor no guarda lo que preguntas ni tu dirección IP: solo la usa un momento para contar las consultas. Cloudflare, que lo aloja, recibe la petición, y tu asistente
            tiene sus propias condiciones. Más en <Link to="/privacidad" className={LINK}>Privacidad y estadísticas</Link>.
          </p>
        </section>
      </div>
    </div>
  );
}

function Client({ name, guide, children }: { name: string; guide: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h3 className="mb-3 border-b border-foreground pb-1.5 text-xl text-foreground">{name}</h3>
      {children}
      <p className="mt-3 text-sm">
        <a href={guide} target="_blank" rel="noreferrer" className={LINK}>Guía oficial<span className="sr-only"> de {name}</span></a>
      </p>
    </section>
  );
}

/** A block to copy (sv-code of Savia). The button shows once the page can copy. */
function Code({ title, code, className = "" }: { title: string; code: string; className?: string }) {
  const [state, setState] = useState<"hidden" | "ready" | "copied">("hidden");
  useEffect(() => {
    if ("clipboard" in navigator) setState("ready");
  }, []);
  useEffect(() => {
    if (state !== "copied") return;
    const id = window.setTimeout(() => setState("ready"), 2000);
    return () => window.clearTimeout(id);
  }, [state]);
  const copy = () => navigator.clipboard.writeText(code).then(() => setState("copied"), () => {});

  return (
    <figure className={`sv-code ${className}`}>
      <figcaption className="sv-code__header">
        <span className="sv-code__title">{title}</span>
        {/* Its room is kept from the start, so that nothing moves. */}
        <button type="button" onClick={copy} className={`sv-btn sv-btn--ghost sv-btn--sm ${state === "hidden" ? "invisible" : ""}`} aria-label={`Copiar: ${title}`}>
          <span aria-live="polite">{state === "copied" ? "Copiado" : "Copiar"}</span>
        </button>
      </figcaption>
      <pre className="sv-code__pre" tabIndex={0}><code>{code}</code></pre>
    </figure>
  );
}
