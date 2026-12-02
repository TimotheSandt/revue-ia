import { join } from "node:path";
import type { Env } from "../config/env.js";
import { AnthropicApiProvider } from "./anthropic-api.js";
import { ClaudeSubscriptionProvider } from "./claude-subscription.js";
import type { Provider } from "./types.js";

export type { Provider, CompleteRequest, CompleteResult, Usage } from "./types.js";
export { completeWithFallback } from "./fallback.js";

/** Construit les fournisseurs dont les identifiants sont présents, dans l'ordre PROVIDER_ORDER. */
export function buildProviders(env: Env): Provider[] {
  const factories: Record<string, () => Provider | undefined> = {
    "claude-api": () =>
      env.ANTHROPIC_API_KEY
        ? new AnthropicApiProvider({
            apiKey: env.ANTHROPIC_API_KEY,
            model: env.CLAUDE_MODEL,
            pricePerMTok:
              env.CLAUDE_PRICE_INPUT_PER_MTOK !== undefined && env.CLAUDE_PRICE_OUTPUT_PER_MTOK !== undefined
                ? { input: env.CLAUDE_PRICE_INPUT_PER_MTOK, output: env.CLAUDE_PRICE_OUTPUT_PER_MTOK }
                : undefined,
          })
        : undefined,
    "claude-subscription": () =>
      env.CLAUDE_CODE_OAUTH_TOKEN
        ? new ClaudeSubscriptionProvider({
            oauthToken: env.CLAUDE_CODE_OAUTH_TOKEN,
            model: env.CLAUDE_MODEL,
            workDir: join(env.DATA_DIR, "claude-home"),
          })
        : undefined,
  };
  return env.PROVIDER_ORDER.map((id) => factories[id]?.()).filter((p): p is Provider => p !== undefined);
}
