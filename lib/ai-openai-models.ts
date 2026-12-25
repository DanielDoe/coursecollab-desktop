/**
 * OpenAI model IDs for CourseCollab.
 *
 * Chosen from 30-day Cora usage (about 1.8M tokens, almost all on the cheap
 * mini tier) and standard API prices per 1M tokens:
 * - gpt-6.2-sol: $2 / $10. Newest reasoning tier. Cheaper than gpt-5.4 ($2.50 / $15)
 *   and far cheaper than gpt-5.6-sol ($5 / $30) or gpt-6-astra ($10 / $50).
 * - gpt-6-luna: $0.10 / $0.50. Summaries. Cheaper than gpt-5.4-nano ($0.20 / $1.25).
 */

/** Cora, student messages, and routine work. */
export function resolveOpenAiDefaultModel(): string {
  return process.env.OPENAI_DEFAULT_MODEL?.trim() || "gpt-6.2-sol"
}

/** Quiz, code, and vision grading. */
export function resolveOpenAiGradingModel(): string {
  return (
    process.env.OPENAI_GRADING_MODEL?.trim() ||
    process.env.OPENAI_SERIOUS_MODEL?.trim() ||
    "gpt-6.2-sol"
  )
}

/** Disputed grades. Same Sol tier. Astra is reserved for a rare env override. */
export function resolveOpenAiExpertModel(): string {
  return (
    process.env.OPENAI_EXPERT_MODEL?.trim() ||
    process.env.OPENAI_REVIEW_MODEL?.trim() ||
    "gpt-6.2-sol"
  )
}

/** Cheapest tier — summaries, announcements, FAQs. */
export function resolveOpenAiFastModel(): string {
  return process.env.OPENAI_FAST_MODEL?.trim() || "gpt-6-luna"
}

/** AI tutor / student hints. */
export function resolveOpenAiTutorModel(): string {
  return (
    process.env.OPENAI_TUTOR_MODEL?.trim() ||
    process.env.OPENAI_DEFAULT_MODEL?.trim() ||
    "gpt-6.2-sol"
  )
}

/** API failure fallback when primary OpenAI model is unavailable. */
export function resolveOpenAiApiFallbackModel(): string {
  return process.env.OPENAI_API_FALLBACK_MODEL?.trim() || "gpt-4o-mini"
}

export function isOpenAiEconomyPreset(preset: string): boolean {
  return (
    preset === "gpt-5.4-mini" ||
    preset === "gpt-5.4-nano" ||
    preset === "gpt-5-mini" ||
    preset === "gpt-4o-mini"
  )
}

export function isOpenAiExpertPreset(preset: string): boolean {
  return preset === "gpt-5.5" || preset === "claude-opus-4-8"
}
