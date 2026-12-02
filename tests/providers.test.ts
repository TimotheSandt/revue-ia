import { randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { loadEnv } from "../src/config/env.js";
import { AnthropicApiProvider } from "../src/providers/anthropic-api.js";
import { ClaudeSubscriptionProvider, type QueryFn } from "../src/providers/claude-subscription.js";
import { completeWithFallback } from "../src/providers/fallback.js";
import { buildProviders } from "../src/providers/index.js";
import type { Provider } from "../src/providers/types.js";

const req = { system: "sys", user: "hello", maxTokens: 100 };

describe("AnthropicApiProvider", () => {
  it("appelle l'API Messages et calcule le coût", async () => {
    const f = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers["x-api-key"]).toBe("k");
      expect(JSON.parse(String(init?.body))).toMatchObject({ model: "m", system: "sys", max_tokens: 100 });
      return new Response(JSON.stringify({ model: "m-1", content: [{ type: "text", text: "salut" }], usage: { input_tokens: 1000, output_tokens: 500 } }));
    });
    const p = new AnthropicApiProvider({ apiKey: "k", model: "m", pricePerMTok: { input: 3, output: 15 }, fetch: f as unknown as typeof fetch });
    const r = await p.complete(req);
    expect(r).toEqual({ text: "salut", model: "m-1", usage: { inputTokens: 1000, outputTokens: 500, costUsd: 0.0105 } });
  });

  it("coût null sans tarifs, erreur typée sur HTTP 4xx", async () => {
    const ok = new AnthropicApiProvider({ apiKey: "k", model: "m", fetch: (async () => new Response(JSON.stringify({ model: "m", content: [], usage: { input_tokens: 1, output_tokens: 1 } }))) as unknown as typeof fetch });
    expect((await ok.complete(req)).usage.costUsd).toBeNull();
    const ko = new AnthropicApiProvider({ apiKey: "k", model: "m", fetch: (async () => new Response("denied", { status: 401 })) as unknown as typeof fetch });
    await expect(ko.complete(req)).rejects.toThrow(/\[claude-api\] HTTP 401/);
  });
});

describe("ClaudeSubscriptionProvider", () => {
  const dir = `${process.env.TMPDIR ?? "/tmp"}/revuo-test-${randomBytes(4).toString("hex")}`;

  it("passe le jeton OAuth, désactive les outils et ne fuit aucun secret", async () => {
    process.env.MASTER_KEY = "secret-du-serveur";
    const queryFn = vi.fn<QueryFn>(() =>
      (async function* () {
        yield { type: "assistant" };
        yield { type: "result", subtype: "success", result: "ok", total_cost_usd: 0.01, usage: { input_tokens: 10, output_tokens: 5 }, modelUsage: { "claude-x": {} } };
      })(),
    );
    const p = new ClaudeSubscriptionProvider({ oauthToken: "tok", model: "m", workDir: dir, queryFn });
    const r = await p.complete(req);
    expect(r).toEqual({ text: "ok", model: "claude-x", usage: { inputTokens: 10, outputTokens: 5, costUsd: 0.01 } });
    const opts = queryFn.mock.calls[0]![0].options as { env: Record<string, string>; tools: string[]; maxTurns: number };
    expect(opts.tools).toEqual([]);
    expect(opts.maxTurns).toBe(1);
    expect(opts.env.CLAUDE_CODE_OAUTH_TOKEN).toBe("tok");
    expect(JSON.stringify(opts.env)).not.toContain("secret-du-serveur");
    delete process.env.MASTER_KEY;
  });

  it("lève une erreur si le SDK renvoie un échec ou rien", async () => {
    const mk = (msgs: unknown[]) => new ClaudeSubscriptionProvider({ oauthToken: "t", model: "m", workDir: dir, queryFn: () => (async function* () { for (const m of msgs) yield m; })() });
    await expect(mk([{ type: "result", subtype: "error_max_turns", is_error: true }]).complete(req)).rejects.toThrow(/échec/);
    await expect(mk([]).complete(req)).rejects.toThrow(/aucune réponse/);
  });
});

describe("repli entre fournisseurs", () => {
  const ok = (id: string): Provider => ({ id, complete: async () => ({ text: id, model: id, usage: { inputTokens: 1, outputTokens: 1, costUsd: null } }) });
  const ko = (id: string): Provider => ({ id, complete: async () => { throw new Error(`${id} down`); } });

  it("passe au suivant et rapporte les échecs", async () => {
    const r = await completeWithFallback([ko("a"), ok("b"), ok("c")], req);
    expect(r.providerId).toBe("b");
    expect(r.failures).toEqual([{ providerId: "a", message: "a down" }]);
  });
  it("échoue si tous échouent ou si la liste est vide", async () => {
    await expect(completeWithFallback([ko("a"), ko("b")], req)).rejects.toThrow(/a down.*b down/);
    await expect(completeWithFallback([], req)).rejects.toThrow(/Aucun fournisseur/);
  });
});

describe("buildProviders", () => {
  const base = { PUBLIC_URL: "https://x.example", MASTER_KEY: randomBytes(32).toString("base64") };
  it("respecte l'ordre et ignore les fournisseurs sans identifiants", () => {
    const env = loadEnv({ ...base, ANTHROPIC_API_KEY: "k", CLAUDE_CODE_OAUTH_TOKEN: "t", PROVIDER_ORDER: "claude-api,claude-subscription,inconnu,constructor,__proto__" });
    expect(buildProviders(env).map((p) => p.id)).toEqual(["claude-api", "claude-subscription"]);
    expect(buildProviders(loadEnv({ ...base, ANTHROPIC_API_KEY: "k" })).map((p) => p.id)).toEqual(["claude-api"]);
    expect(buildProviders(loadEnv(base))).toEqual([]);
  });
});
