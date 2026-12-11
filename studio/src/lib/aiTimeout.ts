/**
 * Dynamic per-model timeout scaled by prompt word count and editing context.
 * Short greetings stay snappy (~14–16s); longer multi-widget prompts get more
 * headroom (up to 38s) while respecting the overall serverless request deadline.
 */
export const MAX_AI_REQUEST_MS = 55_000;
const MIN_PER_MODEL_MS = 14_000;
const MAX_PER_MODEL_MS = 38_000;
const MIN_REMAINING_BUDGET_MS = 6_000;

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
