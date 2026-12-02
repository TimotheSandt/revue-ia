import { ProviderError, type CompleteRequest, type CompleteResult, type Provider } from "./types.js";

export interface AnthropicApiOptions {
  apiKey: string;
  model: string;
  /** Tarifs en USD par million de jetons ; si absents, le coût vaut null. */
  pricePerMTok?: { input: number; output: number };
  fetch?: typeof fetch;
  baseUrl?: string;
}

/** Claude via l'API Messages et une clé API. */
export class AnthropicApiProvider implements Provider {
  readonly id = "claude-api";
  private readonly f: typeof fetch;

  constructor(private readonly o: AnthropicApiOptions) {
    this.f = o.fetch ?? fetch;
  }

  async complete(req: CompleteRequest): Promise<CompleteResult> {
    const res = await this.f(`${this.o.baseUrl ?? "https://api.anthropic.com"}/v1/messages`, {
      method: "POST",
      signal: req.signal,
      headers: {
        "x-api-key": this.o.apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: this.o.model,
        max_tokens: req.maxTokens,
        system: req.system,
        messages: [{ role: "user", content: req.user }],
      }),
    });
    const raw = await res.text();
    if (!res.ok) throw new ProviderError(this.id, `HTTP ${res.status}: ${raw.slice(0, 300)}`, res.status);
    const json = JSON.parse(raw) as {
      model: string;
      content: { type: string; text?: string }[];
      usage: { input_tokens: number; output_tokens: number };
    };
    const text = json.content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
    const { input_tokens: i, output_tokens: o } = json.usage;
    const p = this.o.pricePerMTok;
    return {
      text,
      model: json.model,
      usage: { inputTokens: i, outputTokens: o, costUsd: p ? (i * p.input + o * p.output) / 1_000_000 : null },
    };
  }
}
