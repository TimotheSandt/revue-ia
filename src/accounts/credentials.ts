import type { DatabaseSync } from "node:sqlite";
import type { Env } from "../config/env.js";
import type { SecretStore } from "../db/index.js";
import { envAccounts } from "./users.js";
import { agentCredentials, buildProviders, KNOWN_PROVIDERS, type Billing, type Provider, type ProviderKeys } from "../providers/index.js";
import { ShareStore, withinLimits } from "./shares.js";

/**
 * Jeu d'identifiants d'IA utilisable pour une revue. `keyOwnerId` null = identifiants de l'instance
 * (`.env` et clés saisies par un administrateur) ; `shareId` non null = identifiants partagés par un autre compte (USR-04).
 */
export interface CredentialSet {
  keyOwnerId: number | null;
  shareId: number | null;
  env: Env;
  keys: ProviderKeys;
}

/** Fournisseur prêt à l'emploi, avec le jeu d'identifiants qui le paie (attribution des coûts et limites). */
export interface SourcedProvider extends Provider {
  readonly source: CredentialSet;
}

/** Clés de l'instance saisies sur le site (WEB-09) ; elles priment sur `.env`. */
export const instanceSecretName = (providerId: string) => `provider_key:${providerId}`;
/** Clés propres à un compte (USR-03). */
export const userSecretName = (userId: number, providerId: string) => `user:${userId}:provider_key:${providerId}`;

/**
 * Environnement vu par un compte membre : aucune clé de `.env`, et pas de serveur local de l'instance
 * (Ollama, API compatible) qui s'utiliserait sans clé. Les modèles par défaut restent ceux de `.env`.
 */
export function memberEnv(env: Env): Env {
  const e: Record<string, unknown> = { ...env };
  for (const p of KNOWN_PROVIDERS) {
    e[p.envVar] = undefined;
    if ("urlVar" in p) e[p.urlVar] = undefined;
  }
  return e as Env;
}

/** USR-03 : identifiants d'IA de l'instance et de chaque compte. */
export class Credentials {
  readonly shares: ShareStore;

  constructor(
    private readonly db: DatabaseSync,
    private readonly env: Env,
    private readonly secrets: SecretStore,
    now: () => number = Date.now,
  ) {
    this.shares = new ShareStore(db, now);
  }

  private keysFrom(name: (providerId: string) => string): ProviderKeys {
    const keys: ProviderKeys = {};
    for (const p of KNOWN_PROVIDERS) {
      const v = this.secrets.get(name(p.id));
      if (v) keys[p.key] = v;
    }
    return keys;
  }

  instanceKeys(): ProviderKeys {
    return this.keysFrom(instanceSecretName);
  }

  userKeys(userId: number): ProviderKeys {
    return this.keysFrom((id) => userSecretName(userId, id));
  }

  /**
   * Les administrateurs partagent les identifiants de l'instance (comportement d'avant les comptes) ;
   * un compte inconnu ou absent (installation non rattachée) aussi.
   */
  usesInstance(userId: number | null): boolean {
    if (userId === null) return true;
    const r = this.db.prepare("SELECT login, role FROM users WHERE id = ?").get(userId) as { login: string; role: string } | undefined;
    if (!r) return true;
    return (envAccounts(this.env).get(r.login) ?? r.role) === "admin";
  }

  /** Jeu d'identifiants propre au compte (ou à l'instance pour un administrateur). */
  ownSet(userId: number | null): CredentialSet {
    return this.usesInstance(userId)
      ? { keyOwnerId: null, shareId: null, env: this.env, keys: this.instanceKeys() }
      : { keyOwnerId: userId, shareId: null, env: memberEnv(this.env), keys: this.userKeys(userId!) };
  }

  /**
   * Jeux d'identifiants essayés dans l'ordre pour les dépôts d'un compte : les siens tant que sa limite du mois
   * n'est pas atteinte, puis chaque partage reçu (du plus ancien au plus récent) dans la limite de ce partage.
   */
  setsFor(userId: number | null): CredentialSet[] {
    if (userId === null) return [this.ownSet(null)];
    const sets: CredentialSet[] = [];
    if (withinLimits(this.shares.selfLimits(userId), this.shares.selfUsage(userId))) sets.push(this.ownSet(userId));
    for (const s of this.shares.activeReceived(userId)) {
      if (!withinLimits(s, this.shares.shareUsage(s.id))) continue;
      sets.push({ ...this.ownSet(s.ownerId), shareId: s.id });
    }
    return sets;
  }

  /** Fournisseurs utilisables pour un compte, jeu par jeu, chacun dans l'ordre `order`. */
  providers(userId: number | null, order: readonly string[]): SourcedProvider[] {
    return this.setsFor(userId).flatMap((set) =>
      buildProviders(set.env, set.keys, order).map(
        (p): SourcedProvider => ({ id: p.id, complete: (req) => p.complete(req), source: set, billing: { keyOwnerId: set.keyOwnerId, shareId: set.shareId } }),
      ),
    );
  }

  /** Identifiant Claude du mode agent : le premier jeu qui en a un. */
  agent(
    userId: number | null,
    order: readonly string[],
  ): { creds: NonNullable<ReturnType<typeof agentCredentials>>; source: CredentialSet; billing: Billing } | undefined {
    for (const set of this.setsFor(userId)) {
      const creds = agentCredentials(set.env, set.keys, order);
      if (creds) return { creds, source: set, billing: { keyOwnerId: set.keyOwnerId, shareId: set.shareId } };
    }
    return undefined;
  }
}
