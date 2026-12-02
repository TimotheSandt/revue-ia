import type { InstallationApi, PullRequestInfo } from "../github/app.js";
import { parseDiff, type DiffFile } from "./diff.js";

export interface ContextLimits {
  maxFiles: number;
  maxFileChars: number;
  maxTotalFileChars: number;
  maxTreeEntries: number;
  maxGuidanceChars: number;
}

export const DEFAULT_LIMITS: ContextLimits = {
  maxFiles: 25,
  maxFileChars: 20_000,
  maxTotalFileChars: 120_000,
  maxTreeEntries: 300,
  maxGuidanceChars: 6_000,
};

export interface PullContext {
  repo: string;
  pr: PullRequestInfo;
  diff: DiffFile[];
  /** Diff depuis la dernière revue (revue incrémentale). */
  incremental?: { since: string; diff: DiffFile[] };
  files: { path: string; content: string; truncated: boolean }[];
  guidance: { name: string; content: string }[];
  tree: string[];
}

const GUIDANCE = ["CLAUDE.md", "AGENTS.md", "CONTRIBUTING.md", "README.md"];
const IGNORED = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock|go\.sum)$|\.min\.(js|css)$|\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|map)$/i;

/** Rassemble le diff et le contexte du dépôt pour une PR, dans un budget borné. */
export async function gatherContext(
  api: InstallationApi,
  repo: string,
  number: number,
  opts: { since?: string; limits?: ContextLimits; pr?: PullRequestInfo } = {},
): Promise<PullContext> {
  const limits = opts.limits ?? DEFAULT_LIMITS;
  const pr = opts.pr ?? (await api.getPull(repo, number));
  const diff = parseDiff(await api.getDiff(repo, number));

  let incremental: PullContext["incremental"];
  if (opts.since && opts.since !== pr.head.sha) {
    try {
      incremental = { since: opts.since, diff: parseDiff(await api.compareDiff(repo, opts.since, pr.head.sha)) };
    } catch {
      incremental = undefined; // force-push : l'ancien commit n'existe plus, revue complète
    }
  }

  // Fichiers à lire en entier : ceux touchés depuis la dernière revue d'abord.
  const priority = new Set((incremental?.diff ?? []).map((f) => f.path));
  const candidates = diff
    .filter((f) => f.status !== "deleted" && !f.binary && !IGNORED.test(f.path))
    .sort((a, b) => Number(priority.has(b.path)) - Number(priority.has(a.path)))
    .slice(0, limits.maxFiles);

  const files: PullContext["files"] = [];
  let total = 0;
  for (const f of candidates) {
    if (total >= limits.maxTotalFileChars) break;
    const content = await api.getFile(repo, f.path, pr.head.sha);
    if (content === undefined) continue;
    const room = Math.min(limits.maxFileChars, limits.maxTotalFileChars - total);
    const truncated = content.length > room;
    files.push({ path: f.path, content: truncated ? content.slice(0, room) : content, truncated });
    total += Math.min(content.length, room);
  }

  // Consignes lues sur la branche de base (de confiance), pas sur la PR.
  const guidance: PullContext["guidance"] = [];
  for (const name of GUIDANCE) {
    const c = await api.getFile(repo, name, pr.base.ref);
    if (c) guidance.push({ name, content: c.slice(0, limits.maxGuidanceChars) });
  }

  const tree = await api
    .listTree(repo, pr.head.sha)
    .then((t) => t.slice(0, limits.maxTreeEntries))
    .catch(() => [] as string[]);

  return { repo, pr, diff, incremental, files, guidance, tree };
}
