export interface CompleteRequest {
  system: string;
  user: string;
  maxTokens: number;
  signal?: AbortSignal;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  /** null quand le coût n'est pas connu (ex. tarifs non renseignés). */
  costUsd: number | null;
}

export interface CompleteResult {
  text: string;
  model: string;
  usage: Usage;
}

/** Interface commune à tous les fournisseurs d'IA. */
export interface Provider {
  readonly id: string;
  complete(req: CompleteRequest): Promise<CompleteResult>;
}

export class ProviderError extends Error {
  constructor(
    readonly providerId: string,
    message: string,
    readonly status?: number,
  ) {
    super(`[${providerId}] ${message}`);
  }
}
