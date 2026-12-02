import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /**
   * Adresses des proxys de confiance (syntaxe proxy-addr : IP, CIDR, loopback, linklocal, uniquelocal), séparées par des virgules.
   * X-Forwarded-For n'est lu qu'à travers ces sauts : une adresse forgée par le client est ignorée. Vide = en-tête ignoré.
   * Par défaut : Caddy dans le réseau Docker (adresses privées) ou un proxy local.
   */
  TRUST_PROXY: z.string().trim().default("loopback,uniquelocal"),
  PUBLIC_URL: z.string().url(),
  DATA_DIR: z.string().default("./data"),
  // 32 octets en base64 (openssl rand -base64 32)
  MASTER_KEY: z.string().refine((v) => Buffer.from(v, "base64").length === 32, {
    message: "MASTER_KEY doit être 32 octets en base64",
  }),
  APP_NAME: z.string().min(1).max(34).default("Revuo"),
  // Jeton protégeant la page /setup (création de l'app GitHub). Absent = page désactivée.
  SETUP_TOKEN: z.string().min(16).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  // Jeton de `claude setup-token` (abonnement Claude)
  CLAUDE_CODE_OAUTH_TOKEN: z.string().min(1).optional(),
  CLAUDE_MODEL: z.string().default("claude-sonnet-5-5"),
  CLAUDE_PRICE_INPUT_PER_MTOK: z.coerce.number().nonnegative().optional(),
  CLAUDE_PRICE_OUTPUT_PER_MTOK: z.coerce.number().nonnegative().optional(),
  // Ordre de repli des fournisseurs
  PROVIDER_ORDER: z
    .string()
    .default("claude-subscription,claude-api")
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)),
  // Branches cibles relues ("*" = toutes), séparées par des virgules
  TARGET_BRANCHES: z
    .string()
    .default("*")
    .transform((v) => v.split(",").map((s) => s.trim()).filter(Boolean)),
  REVIEW_LANGUAGE: z.string().default("français"),
  REVIEW_INSTRUCTIONS: z.string().optional(),
  // comment : ne bloque jamais la fusion ; request-changes : peut demander des changements
  REVIEW_MODE: z.enum(["comment", "request-changes"]).default("comment"),
  // simple : diff + fichiers liés en un appel ; agent : le modèle explore le dépôt en lecture seule (Claude uniquement)
  REVIEW_STRATEGY: z.enum(["simple", "agent"]).default("simple"),
  REVIEW_TIMEOUT_MS: z.coerce.number().int().positive().default(300_000),
  // Auteurs de PR autorisés (logins GitHub, séparés par des virgules)
  ALLOWED_AUTHORS: z
    .string()
    .default("")
    .transform((v) => v.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)),
  // Comptes GitHub autorisés à se connecter au site (séparés par des virgules). Vide = site fermé.
  WEB_ALLOWED_LOGINS: z
    .string()
    .default("")
    .transform((v) => v.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)),
  // Durée de vie d'une session du site
  SESSION_TTL_HOURS: z.coerce.number().positive().max(24 * 30).default(12),
});

export type Env = z.infer<typeof schema>;

/** Durée d'une session du site en secondes entières (Max-Age d'un cookie), au moins 1. */
export function sessionTtlSeconds(env: Pick<Env, "SESSION_TTL_HOURS">): number {
  return Math.max(1, Math.round(env.SESSION_TTL_HOURS * 3600));
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Configuration invalide : ${details}`);
  }
  return parsed.data;
}
