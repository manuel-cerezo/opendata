import { readFile } from "node:fs/promises";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { describe, expect, it } from "vitest";
import { MCP_REQUESTS_PER_MINUTE, MCP_TOOLS, MCP_URL } from "@/lib/mcp";
import { clientKey, createWorker, type Env, MAX_BODY } from "./http";
import { repoData } from "./testing";

const worker = createWorker(() => repoData);
const env = (success = true): Env => ({ LIMITER: { limit: async () => ({ success }) } });
const ask = (path: string, init?: RequestInit, on = env()) => worker.fetch(new Request(`https://mcp.example${path}`, init), on);
const post = (body: string, headers: Record<string, string> = {}, on = env()) =>
  ask("/mcp", { method: "POST", body, headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers } }, on);

// Without `signal`: the one of jsdom isn't the one that Request expects.
async function connect(options?: ConstructorParameters<typeof Client>[1]) {
  const client = new Client({ name: "test", version: "1" }, options);
  await client.connect(new StreamableHTTPClientTransport(new URL(MCP_URL), { fetch: (url, init) => worker.fetch(new Request(url, { ...init, signal: null }), env()) }));
  return client;
}
const textOf = (result: unknown) => (result as { content: { text: string }[] }).content[0].text;

describe("a real client", () => {
  it.each([["2025", undefined], ["2026", { versionNegotiation: { mode: "auto" as const } }]])("of %s lists the tools and calls them", async (_, options) => {
    const client = await connect(options);
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name)).toEqual(MCP_TOOLS.map((t) => t.name));
    for (const tool of tools) {
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
      expect(tool.description!.length).toBeLessThan(500);
    }
    const result = await client.callTool({ name: "embalses_estado", arguments: { cuenca: "Tajo" } });
    expect(result.isError).toBeFalsy();
    expect(JSON.parse(textOf(result))).toMatchObject({ datos: { ambito: "Cuenca: Tajo" }, fuentes: [{ provisional: true }] });
    await client.close();
  });

  it("gets a clear error for a bad parameter", async () => {
    const client = await connect();
    const call = async (name: string, args: Record<string, unknown>) => {
      const result = await client.callTool({ name, arguments: args });
      expect(result.isError).toBe(true);
      return textOf(result);
    };
    expect(await call("paro", { provincia: "Narnia" })).toContain("No hay ninguna provincia que se llame «Narnia»");
    expect(await call("carburantes", { dias: 9999 })).toMatch(/370/);
    // No addresses nor files from outside.
    expect(await call("carburantes", { url: "https://example.com" })).toMatch(/url/);
    await client.close();
  });
});

describe("the address", () => {
  it("sends the browsers to the page with the instructions", async () => {
    const browser = { headers: { Accept: "text/html,application/xhtml+xml" } };
    for (const response of [await ask("/mcp", browser), await ask("/"), await ask("/data/embalses.json")]) {
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("https://opendata.manuelcerezo.com/mcp");
    }
    expect((await ask("/.well-known/oauth-protected-resource")).status).toBe(404);
  });

  it("only takes POST, and answers other webs", async () => {
    expect((await ask("/mcp")).status).toBe(405);
    expect((await ask("/mcp", { method: "DELETE" })).status).toBe(405);
    const preflight = await ask("/mcp", { method: "OPTIONS" });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("rejects what isn't one small request", async () => {
    expect((await post("{")).status).toBe(400);
    expect((await post(`[${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" })}]`)).status).toBe(400);
    expect((await post(`"${"a".repeat(MAX_BODY)}"`)).status).toBe(413);
  });

  it("says when to come back to whoever goes over the limit", async () => {
    const response = await post("{}", {}, env(false));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(await response.json()).toMatchObject({ error: { message: expect.stringContaining(`${MCP_REQUESTS_PER_MINUTE} por minuto`) } });
  });

  it("counts by address, and by network in IPv6", () => {
    expect(clientKey("203.0.113.7")).toBe("203.0.113.7");
    expect(clientKey("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2");
    expect(clientKey("2001:0db8:0001:0002:0:0:0:9")).toBe("2001:db8:1:2");
    expect(clientKey("2001:db8::1")).toBe("2001:db8:0:0");
    expect(clientKey(null)).toBe("unknown");
  });
});

describe("what is written elsewhere", () => {
  it("has the limit of the settings of the Worker", async () => {
    const settings = await readFile("mcp/wrangler.jsonc", "utf8");
    const limits = [...settings.matchAll(/"limit": (\d+), "period": (\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(limits).toEqual([[MCP_REQUESTS_PER_MINUTE, 60], [MCP_REQUESTS_PER_MINUTE, 60]]);
    expect(settings).toContain(`"pattern": "${new URL(MCP_URL).host}"`);
  });

  it("is in llms.txt, with every tool", async () => {
    const text = await readFile("public/llms.txt", "utf8");
    expect(text).toContain(MCP_URL);
    for (const { name } of MCP_TOOLS) expect(text).toContain(`\`${name}\``);
  });
});
