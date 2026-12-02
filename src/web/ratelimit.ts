/** Limitation de débit par clé (IP), fenêtre fixe, en mémoire. Suffit pour une seule instance. */
export class RateLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();
  private nextSweep = 0;

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
    /** Nombre maximal de clés suivies (protège la mémoire face à une rafale d'adresses). */
    private readonly maxKeys = 50_000,
  ) {}

  /** true si la requête est permise, false si la limite est atteinte. */
  take(key: string): boolean {
    const t = this.now();
    // Purge des fenêtres expirées au plus une fois par minute (ou par fenêtre si elle est plus courte).
    if (t >= this.nextSweep) {
      for (const [k, v] of this.hits) if (v.resetAt <= t) this.hits.delete(k);
      this.nextSweep = t + Math.min(this.windowMs, 60_000);
    }
    const cur = this.hits.get(key);
    if (cur && cur.resetAt > t) {
      cur.count += 1;
      return cur.count <= this.limit;
    }
    if (!cur && this.hits.size >= this.maxKeys && !this.evictOne(t)) return false;
    this.hits.set(key, { count: 1, resetAt: t + this.windowMs });
    return true;
  }

  /** Libère la plus ancienne clé expirée ou encore sous la limite ; une clé bloquée n'est jamais oubliée avant terme. */
  private evictOne(t: number): boolean {
    for (const [k, v] of this.hits) {
      if (v.resetAt <= t || v.count <= this.limit) {
        this.hits.delete(k);
        return true;
      }
    }
    return false;
  }

  get size(): number {
    return this.hits.size;
  }
}
