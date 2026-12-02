import { z } from "zod";

export const SEVERITIES = ["critical", "major", "minor", "nit"] as const;

export const reviewOutputSchema = z.object({
  summary: z.string().min(1),
  verdict: z.enum(["approve", "comment", "request_changes"]).default("comment"),
  findings: z
    .array(
      z.object({
        path: z.string().min(1),
        line: z.coerce.number().int().positive(),
        severity: z.enum(SEVERITIES).default("minor"),
        title: z.string().min(1),
        body: z.string().min(1),
        suggestion: z.string().optional(),
      }),
    )
    .default([]),
});

export type ReviewOutput = z.infer<typeof reviewOutputSchema>;
export type Finding = ReviewOutput["findings"][number];

/** Extrait et valide le JSON de la réponse du modèle (avec ou sans bloc de code). */
export function parseReviewOutput(text: string): ReviewOutput {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
  const candidate = fenced?.[1] ?? text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("réponse du modèle sans JSON");
  let raw: unknown;
  try {
    raw = JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new Error("JSON du modèle illisible");
  }
  const parsed = reviewOutputSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`JSON du modèle non conforme : ${parsed.error.issues.map((i) => i.path.join(".") + " " + i.message).join("; ")}`);
  }
  return parsed.data;
}
