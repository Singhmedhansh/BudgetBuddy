export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}
export interface CompletionRequest {
  system: string;
  messages: ChatMessage[];
  maxOutputTokens: number;
  signal?: AbortSignal;
  /** "light": a simple, general question that a smaller, roomier model can answer. */
  tier?: "light";
  /** True when nothing about the person is in the request. Only then may a provider that can log inputs be used. */
  general?: boolean;
  /** Per-call timeout; the gateway sets it from configuration. */
  timeoutMs?: number;
}
export interface CompletionResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
  /** The provider stopped because the output limit was reached, so the text ends part-way. */
  truncated?: boolean;
}

export type ProviderErrorKind =
  | "rate_limit"
  | "auth"
  | "server"
  | "bad_request"
  | "network"
  | "timeout"
  | "empty"
  /** The provider refused to answer this prompt (a safety block). Another key of the same provider would refuse it too. */
  | "blocked"
  | "model_unavailable";

/** A provider failure with a safe, key-free message. `kind` decides whether failing over to another key is sensible. */
export class ProviderError extends Error {
  constructor(
    public readonly kind: ProviderErrorKind,
    public readonly retryAfterMs?: number,
    /** The HTTP status, when there was one. Safe to log: it carries nothing from the request or the reply. */
    public readonly status?: number,
  ) {
    super(`AI provider error: ${kind}`);
  }
  /** Worth trying a different key or provider. A bad request will fail the same way everywhere, so it is not. */
  get failoverWorthy() {
    return this.kind !== "bad_request";
  }
}

export interface ProviderClient {
  id: "gemini" | "groq" | "openrouter" | "cloudflare" | "mistral";
  complete(
    apiKey: string,
    model: string,
    req: CompletionRequest,
  ): Promise<CompletionResult>;
  /** Same call, but text is handed over as it is written. Optional: a provider without it is called once and shown whole. */
  stream?(
    apiKey: string,
    model: string,
    req: CompletionRequest,
    onDelta: (text: string) => void,
  ): Promise<CompletionResult>;
}
