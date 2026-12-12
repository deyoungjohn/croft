/**
 * Dynamic per-model timeout scaled by prompt word count and editing context,
 * plus shared OpenRouter model chain configuration (1 fast :free tier ->
 * two independent ultra-cheap paid OpenRouter fallbacks routed through
 * OPENROUTER_API_KEY).
 */
export const MAX_AI_REQUEST_MS = 55_000;
const MIN_PER_MODEL_MS = 14_000;
const MAX_PER_MODEL_MS = 38_000;
const MIN_REMAINING_BUDGET_MS = 6_000;
const FREE_ATTEMPT_CAP_MS = 10_000;
const PAID_FALLBACK_RESERVE_MS = 22_000;

export const OPENROUTER_DEFAULT_MODEL = "nvidia/nemotron-3.5-super-vl:free";
export const OPENROUTER_PAID_FALLBACK_MODEL = "google/gemini-2.5-flash-lite";
export const OPENROUTER_SECONDARY_PAID_FALLBACK_MODEL = "openai/gpt-4.1-nano";

export function isFreeOpenRouterModel(model: string): boolean {
  const m = model.trim().toLowerCase();
  return m.endsWith(":free") || m === "openrouter/free";
}

/**
 * Builds a deduplicated 3-model OpenRouter chain:
 * 1. Primary model (`OPENROUTER_MODEL` or default `:free` model — 10s cap)
 * 2. Primary paid OpenRouter fallback (`OPENROUTER_FALLBACK_MODEL` or
 *    `google/gemini-2.5-flash-lite`, $0.10/$0.40 per 1M via Google AI Studio)
 * 3. Secondary paid OpenRouter fallback (`openai/gpt-4.1-nano`, $0.10/$0.40
 *    per 1M via Azure — independent provider resilience)
 */
export function buildOpenRouterModelChain(
  primaryOverride?: string,
  paidFallbackOverride?: string
): string[] {
  const primary = primaryOverride?.trim() || OPENROUTER_DEFAULT_MODEL;
  const paidFallback = paidFallbackOverride?.trim() || OPENROUTER_PAID_FALLBACK_MODEL;

  const chain: string[] = [primary];
  if (!chain.includes(paidFallback)) {
    chain.push(paidFallback);
  }
  if (!chain.includes(OPENROUTER_SECONDARY_PAID_FALLBACK_MODEL)) {
    chain.push(OPENROUTER_SECONDARY_PAID_FALLBACK_MODEL);
  }
  return chain.slice(0, 3);
}

export function countPromptWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function computePerModelTimeoutMs(
  promptText: string,
  hasExistingContext = false
): number {
  const words = countPromptWords(promptText);
  const rawMs = 14_000 + words * 300 + (hasExistingContext ? 4_000 : 0);
  return Math.max(MIN_PER_MODEL_MS, Math.min(MAX_PER_MODEL_MS, rawMs));
}

/**
 * Returns the timeout (ms) for the next upstream model attempt, clamped to the
 * remaining serverless request deadline. Returns 0 if too little time remains.
 */
export function remainingModelTimeoutMs(
  perModelMs: number,
  startedAt: number,
  maxRequestMs = MAX_AI_REQUEST_MS
): number {
  const elapsed = Date.now() - startedAt;
  const remaining = maxRequestMs - elapsed;
  if (remaining < MIN_REMAINING_BUDGET_MS) return 0;
  return Math.min(perModelMs, remaining);
}

/**
 * Computes timeout for a candidate model in the fallback chain. When running a
 * `:free` model while paid OpenRouter fallbacks are queued behind it, caps the
 * free attempt to 10s and reserves `PAID_FALLBACK_RESERVE_MS` so slow/hung
 * free upstreams roll over rapidly without starving paid fallbacks.
 */
export function attemptTimeoutMs(
  perModelMs: number,
  startedAt: number,
  hasPaidFallbackQueued: boolean,
  maxRequestMs = MAX_AI_REQUEST_MS
): number {
  if (!hasPaidFallbackQueued) {
    return remainingModelTimeoutMs(perModelMs, startedAt, maxRequestMs);
  }
  const elapsed = Date.now() - startedAt;
  const remainingBeforeReserve = maxRequestMs - elapsed - PAID_FALLBACK_RESERVE_MS;
  if (remainingBeforeReserve < MIN_REMAINING_BUDGET_MS) return 0;
  return Math.min(perModelMs, FREE_ATTEMPT_CAP_MS, remainingBeforeReserve);
}
