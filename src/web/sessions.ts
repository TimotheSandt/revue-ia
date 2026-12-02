import { createHash, randomBytes } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";

export interface Session {
  login: string;
  githubId: number;
  csrf: string;
  /** Second facteur validé pour cette session. */
  mfaOk: boolean;
  expiresAt: number;
}

const hash = (id: string) => createHash("sha256").update(id).digest("hex");

/**
 * Sessions du site, en base. Seule l'empreinte SHA-256 de l'identifiant est stockée :
 * une fuite de la base ne permet pas de reprendre une session.
 */
export class SessionStore {
  constructor(
    private readonly db: DatabaseSync,
    private readonly now: () => number = Date.now,
  ) {}

  create(login: string, githubId: number, ttlMs: number, mfaOk = false): { id: string; session: Session } {
    this.db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(this.now());
    const id = randomBytes(32).toString("base64url");
    const session: Session = { login, githubId, csrf: randomBytes(24).toString("base64url"), mfaOk, expiresAt: this.now() + ttlMs };
    this.db
      .prepare("INSERT INTO sessions (id_hash, login, github_id, csrf, mfa_ok, created_at, expires_at) VALUES (?,?,?,?,?,?,?)")
      .run(hash(id), login, githubId, session.csrf, mfaOk ? 1 : 0, this.now(), session.expiresAt);
    return { id, session };
  }

  get(id: string | undefined): Session | undefined {
    if (!id) return undefined;
    const row = this.db
      .prepare("SELECT login, github_id, csrf, mfa_ok, expires_at FROM sessions WHERE id_hash = ?")
      .get(hash(id)) as { login: string; github_id: number; csrf: string; mfa_ok: number; expires_at: number } | undefined;
    if (!row) return undefined;
    if (row.expires_at < this.now()) {
      this.destroy(id);
      return undefined;
    }
    return { login: row.login, githubId: row.github_id, csrf: row.csrf, mfaOk: row.mfa_ok === 1, expiresAt: row.expires_at };
  }

  /** La session existe-t-elle encore (non révoquée, non expirée) ? */
  alive(id: string): boolean {
    return this.get(id) !== undefined;
  }

  destroy(id: string): void {
    this.db.prepare("DELETE FROM sessions WHERE id_hash = ?").run(hash(id));
  }

  /** Ferme toutes les sessions d'un compte (après changement de facteurs, par exemple). */
  destroyAllFor(login: string, exceptId?: string): void {
    if (exceptId) this.db.prepare("DELETE FROM sessions WHERE login = ? AND id_hash <> ?").run(login, hash(exceptId));
    else this.db.prepare("DELETE FROM sessions WHERE login = ?").run(login);
  }
}
