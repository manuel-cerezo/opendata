import { createMcpHandler } from "@modelcontextprotocol/server";
import { MCP_PATH, MCP_REQUESTS_PER_MINUTE } from "@/lib/mcp";
import type { Load } from "./data";
import { createServer } from "./server";
import { WEB } from "./tools";

export interface Env {
  /** Counter of requests of Cloudflare (mcp/wrangler.jsonc). */
  LIMITER: { limit(options: { key: string }): Promise<{ success: boolean }> };
  /** Only in local: the files of public/, instead of those of the published web. */
  LOCAL_DATA?: { fetch(url: string, init?: RequestInit): Promise<Response> };
}

/** Largest request accepted, in bytes: a call to a tool doesn't reach one kilobyte. */
export const MAX_BODY = 32 * 1024;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "*, Authorization",
  "Access-Control-Expose-Headers": "Retry-After",
  "Access-Control-Max-Age": "86400",
};

const rpcError = (status: number, code: number, message: string, headers: Record<string, string> = {}) =>
  Response.json({ jsonrpc: "2.0", id: null, error: { code, message } }, { status, headers });

/**
 * Who is asking, only to count requests: a home has a whole /64 of IPv6 addresses, so that is
 * the unit. It isn't kept nor logged.
 */
export function clientKey(ip: string | null): string {
  if (!ip) return "unknown";
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const groups = tail === undefined ? start : [...start, ...Array<string>(Math.max(0, 8 - start.length - end.length)).fill("0"), ...end];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}

/** The body as text, or null as soon as it goes over the limit. */
async function readBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length")) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

const silent = () => {};

function createHandler(load: Load) {
  return createMcpHandler(() => createServer(load), {
    responseMode: "json",
    // Nothing changes while it is connected, so there is nothing to subscribe to.
    maxSubscriptions: 0,
    // Not even the errors: they could carry what was asked.
    logger: { warn: silent },
    onerror: silent,
  });
}

async function serve(request: Request, env: Env, handler: ReturnType<typeof createHandler>): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname !== MCP_PATH) {
    // Clients look here for how to sign in: there is nothing, because no account is needed.
    if (pathname.startsWith("/.well-known/")) return new Response(null, { status: 404 });
    return Response.redirect(`${WEB}/mcp`, 302);
  }
  if (request.method === "OPTIONS") return new Response(null, { status: 204 });
  // Someone who opens the address in a browser gets the instructions.
  if (request.method === "GET" && request.headers.get("accept")?.includes("text/html")) return Response.redirect(`${WEB}/mcp`, 302);
  if (request.method !== "POST") return rpcError(405, -32000, "Este servidor MCP solo acepta POST.", { Allow: "POST, OPTIONS" });

  const { success } = await env.LIMITER.limit({ key: clientKey(request.headers.get("cf-connecting-ip")) });
  if (!success) {
    return rpcError(429, -32000, `Demasiadas peticiones: el límite es de ${MCP_REQUESTS_PER_MINUTE} por minuto. Espera un minuto.`, { "Retry-After": "60" });
  }

  const text = await readBody(request);
  if (text === null) return rpcError(413, -32600, "La petición es demasiado grande.");
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(text);
  } catch {
    return rpcError(400, -32700, "La petición no es un JSON válido.");
  }
  // One request each time: a batch would get past the limit.
  if (Array.isArray(parsedBody)) return rpcError(400, -32600, "No se admiten varias peticiones a la vez.");
  return handler.fetch(new Request(request.url, { method: "POST", headers: request.headers, body: text }), { parsedBody });
}

/** The Worker, with its data from `load`: apart so that the tests can use the files of the repo. */
export function createWorker(loaderOf: (env: Env) => Load) {
  let handler: ReturnType<typeof createHandler> | undefined;
  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      handler ??= createHandler(loaderOf(env));
      const response = await serve(request, env, handler);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(CORS)) headers.set(key, value);
      if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
      headers.set("X-Content-Type-Options", "nosniff");
      return new Response(response.body, { status: response.status, headers });
    },
  };
}
