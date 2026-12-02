import { join } from "node:path";
import type { Env } from "../config/env.js";
import { AnthropicApiProvider } from "./anthropic-api.js";
import { ClaudeSubscriptionProvider } from "./claude-subscription.js";
import type { Provider } from "./types.js";

export type { Provider, CompleteRequest, CompleteResult, Usage } from "./types.js";
export { completeWithFallback } from "./fallback.js";

/** Identifiants des fournisseurs, saisis sur le site (prioritaires) ou lus dans l'environnement. */
export interface ProviderKeys {
  anthropicApiKey?: string;
  claudeOauthToken?: string;
}

/** Fournisseurs connus : identifiant, libellé, variable d'environnement de repli. */
export const KNOWN_PROVIDERS = [
  { id: "claude-subscription", label: "Claude (abonnement, jeton `claude setup-token`)", key: "claudeOauthToken", envVar: "CLAUDE_CODE_OAUTH_TOKEN" },
  { id: "claude-api", label: "Claude (clé API Anthropic)", key: "anthropicApiKey", envVar: "ANTHROPIC_API_KEY" },
] as const;

/** Construit les fournisseurs dont les identifiants sont présents, dans l'ordre PROVIDER_ORDER. */
export function buildProviders(env: Env, keys: ProviderKeys = {}): Provider[] {
  const apiKey = keys.anthropicApiKey ?? env.ANTHROPIC_API_KEY;
  const oauthToken = keys.claudeOauthToken ?? env.CLAUDE_CODE_OAUTH_TOKEN;
  const factories: Record<string, () => Provider | undefined> = {
    "claude-api": () =>
      apiKey
        ? new AnthropicApiProvider({
            apiKey,
            model: env.CLAUDE_MODEL,
            pricePerMTok:
              env.CLAUDE_PRICE_INPUT_PER_MTOK !== undefined && env.CLAUDE_PRICE_OUTPUT_PER_MTOK !== undefined
                ? { input: env.CLAUDE_PRICE_INPUT_PER_MTOK, output: env.CLAUDE_PRICE_OUTPUT_PER_MTOK }
                : undefined,
          })
        : undefined,
    "claude-subscription": () =>
      oauthToken
        ? new ClaudeSubscriptionProvider({
            oauthToken,
            model: env.CLAUDE_MODEL,
            workDir: join(env.DATA_DIR, "claude-home"),
          })
        : undefined,
  };
  return env.PROVIDER_ORDER.map((id) => factories[id]?.()).filter((p): p is Provider => p !== undefined);
}
