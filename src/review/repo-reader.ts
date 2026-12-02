import type { InstallationApi } from "../github/app.js";

export const READER_LIMITS = {
  listMax: 500,
  readMaxLines: 800,
  readMaxChars: 60_000,
  searchMaxFiles: 120,
  searchMaxHits: 60,
  totalReadChars: 600_000,
};

/**
 * Lecture du dépôt à un commit donné, pour le mode agent.
 * Seuls les fichiers de l'arbre du commit sont accessibles, via l'API GitHub :
 * aucun accès au système de fichiers du serveur.
 */
export class RepoReader {
  private tree?: Set<string>;
  private readonly cache = new Map<string, string | undefined>();
  private readChars = 0;

  constructor(
    private readonly api: Pick<InstallationApi, "listTree" | "getFile">,
    readonly repo: string,
    readonly sha: string,
  ) {}

  private async files(): Promise<Set<string>> {
    this.tree ??= new Set(await this.api.listTree(this.repo, this.sha));
    return this.tree;
  }

  /** Normalise un chemin relatif ; undefined s'il sort du dépôt. */
  static normalize(p: string): string | undefined {
    const parts: string[] = [];
    for (const seg of p.replace(/\\/g, "/").split("/")) {
      if (seg === "" || seg === ".") continue;
      if (seg === "..") return undefined;
      parts.push(seg);
    }
    return parts.length ? parts.join("/") : undefined;
  }

  private async content(path: string): Promise<string | undefined> {
    if (this.cache.has(path)) return this.cache.get(path);
    if (this.readChars > READER_LIMITS.totalReadChars) throw new Error("budget de lecture épuisé pour cette revue");
    const text = await this.api.getFile(this.repo, path, this.sha);
    const ok = text !== undefined && !text.includes("\u0000") ? text : undefined;
    this.readChars += ok?.length ?? 0;
    this.cache.set(path, ok);
    return ok;
  }

  async listFiles(prefix = ""): Promise<string> {
    const norm = prefix ? RepoReader.normalize(prefix) : "";
    if (norm === undefined) return "Chemin invalide.";
    const all = [...(await this.files())].filter((f) => !norm || f === norm || f.startsWith(`${norm}/`)).sort();
    const shown = all.slice(0, READER_LIMITS.listMax);
    return all.length === 0
      ? "Aucun fichier."
      : shown.join("\n") + (all.length > shown.length ? `\n… ${all.length - shown.length} autres fichiers (précisez un préfixe)` : "");
  }

  async readFile(path: string, startLine = 1, endLine?: number): Promise<string> {
    const norm = RepoReader.normalize(path);
    if (!norm || !(await this.files()).has(norm)) return `Fichier introuvable dans le dépôt : ${path}`;
    const text = await this.content(norm);
    if (text === undefined) return `Fichier binaire ou illisible : ${norm}`;
    const lines = text.split("\n");
    const start = Math.max(1, Math.floor(startLine));
    const end = Math.min(lines.length, Math.floor(endLine ?? start + READER_LIMITS.readMaxLines - 1), start + READER_LIMITS.readMaxLines - 1);
    let out = "";
    for (let i = start; i <= end; i++) {
      const l = `${String(i).padStart(5)}  ${lines[i - 1]}\n`;
      if (out.length + l.length > READER_LIMITS.readMaxChars) {
        out += `… (tronqué, reprenez à la ligne ${i})\n`;
        return out;
      }
      out += l;
    }
    if (end < lines.length) out += `… (${lines.length} lignes au total, reprenez à la ligne ${end + 1})\n`;
    return out || "Fichier vide.";
  }

  /** Recherche d'une expression régulière dans les fichiers sous `prefix` (nombre de fichiers borné). */
  async search(pattern: string, prefix = ""): Promise<string> {
    let re: RegExp;
    try {
      if (pattern.length > 200) throw new Error();
      re = new RegExp(pattern, "i");
    } catch {
      return "Expression régulière invalide.";
    }
    const norm = prefix ? RepoReader.normalize(prefix) : "";
    if (norm === undefined) return "Chemin invalide.";
    const candidates = [...(await this.files())].filter((f) => !norm || f === norm || f.startsWith(`${norm}/`)).sort();
    const scanned = candidates.slice(0, READER_LIMITS.searchMaxFiles);
    const hits: string[] = [];
    for (const f of scanned) {
      const text = await this.content(f);
      if (!text) continue;
      const lines = text.split("\n");
      for (let i = 0; i < lines.length && hits.length < READER_LIMITS.searchMaxHits; i++) {
        if (re.test(lines[i]!)) hits.push(`${f}:${i + 1}: ${lines[i]!.slice(0, 200)}`);
      }
      if (hits.length >= READER_LIMITS.searchMaxHits) break;
    }
    const note = candidates.length > scanned.length ? `\n(${candidates.length - scanned.length} fichiers non parcourus : précisez un préfixe)` : "";
    return (hits.length ? hits.join("\n") : "Aucun résultat.") + note;
  }
}
