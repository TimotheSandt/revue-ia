export interface DiffLine {
  kind: "add" | "ctx" | "del";
  /** Numéro de ligne côté nouveau fichier (add et ctx). */
  newLine?: number;
  text: string;
}

export interface DiffFile {
  path: string;
  status: "added" | "deleted" | "modified" | "renamed";
  binary: boolean;
  lines: DiffLine[];
}

/** Analyse un diff unifié (format `git diff` / API GitHub). */
export function parseDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = [];
  let cur: DiffFile | undefined;
  let newLine = 0;
  let inHunk = false;
  let oldPath = "";

  for (const line of diff.split("\n")) {
    if (line.startsWith("diff --git ")) {
      const m = /^diff --git a\/(.+) b\/(.+)$/.exec(line);
      oldPath = m?.[1] ?? "";
      cur = { path: m?.[2] ?? "", status: "modified", binary: false, lines: [] };
      files.push(cur);
      inHunk = false;
      continue;
    }
    if (!cur) continue;
    if (!inHunk) {
      if (line.startsWith("new file mode")) cur.status = "added";
      else if (line.startsWith("deleted file mode")) cur.status = "deleted";
      else if (line.startsWith("rename from ")) cur.status = "renamed";
      else if (line.startsWith("Binary files") || line.startsWith("GIT binary patch")) cur.binary = true;
      else if (line.startsWith("+++ ")) {
        const p = line.slice(4);
        if (p === "/dev/null") cur.path = oldPath;
        else if (p.startsWith("b/")) cur.path = p.slice(2);
      }
    }
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
    if (h) {
      newLine = Number(h[1]);
      inHunk = true;
      continue;
    }
    if (!inHunk) continue;
    if (line.startsWith("+")) cur.lines.push({ kind: "add", newLine: newLine++, text: line.slice(1) });
    else if (line.startsWith("-")) cur.lines.push({ kind: "del", text: line.slice(1) });
    else if (line.startsWith(" ")) cur.lines.push({ kind: "ctx", newLine: newLine++, text: line.slice(1) });
    // "\ No newline at end of file" et lignes vides finales : ignorées
  }
  return files;
}

/** Lignes commentables côté droit (ajoutées ou de contexte). */
export function commentableLines(file: DiffFile): Set<number> {
  const s = new Set<number>();
  for (const l of file.lines) if (l.newLine !== undefined) s.add(l.newLine);
  return s;
}

/**
 * Rend le diff avec le numéro de ligne du nouveau fichier en tête de chaque ligne,
 * pour que le modèle cite des numéros exacts. Tronque proprement au budget de caractères.
 */
export function annotateDiff(files: DiffFile[], maxChars: number): { text: string; omitted: string[] } {
  const parts: string[] = [];
  const omitted: string[] = [];
  let used = 0;
  for (const f of files) {
    if (f.binary) {
      omitted.push(`${f.path} (binaire)`);
      continue;
    }
    const body = f.lines
      .map((l) =>
        l.kind === "del"
          ? `      -${l.text}`
          : `${String(l.newLine).padStart(5)} ${l.kind === "add" ? "+" : " "}${l.text}`,
      )
      .join("\n");
    const block = `=== ${f.path} (${f.status}) ===\n${body}\n`;
    if (used + block.length > maxChars) {
      omitted.push(`${f.path} (trop volumineux)`);
      continue;
    }
    parts.push(block);
    used += block.length;
  }
  return { text: parts.join("\n"), omitted };
}
