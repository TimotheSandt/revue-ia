import { ProviderError, type CompleteRequest, type CompleteResult, type Provider } from "./types.js";

export interface FallbackResult extends CompleteResult {
  providerId: string;
  /** Fournisseurs essayés et en échec avant celui qui a répondu. */
  failures: { providerId: string; message: string }[];
}

/** Essaie les fournisseurs dans l'ordre ; le premier qui répond l'emporte. */
export async function completeWithFallback(providers: Provider[], req: CompleteRequest): Promise<FallbackResult> {
  if (providers.length === 0) throw new Error("Aucun fournisseur d'IA configuré");
  const failures: FallbackResult["failures"] = [];
  for (const p of providers) {
    try {
      const res = await p.complete(req);
      return { ...res, providerId: p.id, failures };
    } catch (e) {
      if (req.signal?.aborted) throw e;
      failures.push({ providerId: p.id, message: e instanceof Error ? e.message : String(e) });
    }
  }
  throw new ProviderError("fallback", `tous les fournisseurs ont échoué : ${failures.map((f) => f.message).join(" | ")}`);
}
