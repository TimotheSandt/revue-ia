import type { DatabaseSync } from "node:sqlite";
import type { Usage } from "../providers/types.js";

export interface FindingRecord {
  path: string;
  line: number;
  severity: string;
  title: string;
  placed: boolean;
}

/** Historique des revues, des constats et des livraisons de webhooks. */
export class ReviewStore {
  constructor(private readonly db: DatabaseSync) {}

  /** true la première fois qu'un identifiant de livraison est vu (GitHub peut rejouer). */
  claimDelivery(id: string): boolean {
    if (!id) return true;
    return Number(this.db.prepare("INSERT OR IGNORE INTO deliveries (id) VALUES (?)").run(id).changes) > 0;
  }

  /** Démarre une revue ; undefined si ce commit est déjà relu ou en cours (sauf `force`). */
  begin(repo: string, pr: number, sha: string, trigger: string, force: boolean): number | undefined {
    if (!force) {
      const dup = this.db
        .prepare("SELECT id FROM reviews WHERE repo=? AND pr_number=? AND head_sha=? AND status IN ('running','done')")
        .get(repo, pr, sha);
      if (dup) return undefined;
    }
    const r = this.db
      .prepare("INSERT INTO reviews (repo, pr_number, head_sha, trigger, status) VALUES (?,?,?,?, 'running')")
      .run(repo, pr, sha, trigger);
    return Number(r.lastInsertRowid);
  }

  finish(id: number, o: { provider: string; model: string; usage: Usage; summary: string }): void {
    this.db
      .prepare(
        `UPDATE reviews SET status='done', provider=?, model=?, input_tokens=?, output_tokens=?, cost_usd=?, summary=?, finished_at=datetime('now') WHERE id=?`,
      )
      .run(o.provider, o.model, o.usage.inputTokens, o.usage.outputTokens, o.usage.costUsd, o.summary, id);
  }

  fail(id: number, error: string): void {
    this.db.prepare("UPDATE reviews SET status='failed', error=?, finished_at=datetime('now') WHERE id=?").run(error.slice(0, 1000), id);
  }

  /** Dernier commit relu avec succès pour cette PR. */
  lastReviewedSha(repo: string, pr: number): string | undefined {
    const row = this.db
      .prepare("SELECT head_sha FROM reviews WHERE repo=? AND pr_number=? AND status='done' ORDER BY id DESC LIMIT 1")
      .get(repo, pr) as { head_sha: string } | undefined;
    return row?.head_sha;
  }

  addFindings(reviewId: number, findings: FindingRecord[]): void {
    const st = this.db.prepare("INSERT INTO findings (review_id, path, line, severity, title, placed) VALUES (?,?,?,?,?,?)");
    for (const f of findings) st.run(reviewId, f.path, f.line, f.severity, f.title, f.placed ? 1 : 0);
  }

  /** Constats déjà signalés sur cette PR (pour éviter les doublons aux revues suivantes). */
  previousFindings(repo: string, pr: number): FindingRecord[] {
    const rows = this.db
      .prepare(
        `SELECT f.path, f.line, f.severity, f.title, f.placed FROM findings f JOIN reviews r ON r.id=f.review_id
         WHERE r.repo=? AND r.pr_number=? AND r.status='done' ORDER BY f.id DESC LIMIT 100`,
      )
      .all(repo, pr) as { path: string; line: number; severity: string; title: string; placed: number }[];
    return rows.map((r) => ({ ...r, placed: r.placed === 1 }));
  }
}
