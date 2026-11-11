/** Claude Code's model id suffix for the long context window. */
const EXTENDED_SUFFIX = "[1m]"

export const ContextVariant = { Standard: "standard", Extended: "extended" } as const
export type ContextVariant = (typeof ContextVariant)[keyof typeof ContextVariant]

export const contextVariant = (model: string): ContextVariant =>
  model.endsWith(EXTENDED_SUFFIX) ? ContextVariant.Extended : ContextVariant.Standard

/** The model id for the same model with the other context window. */
export function withContextVariant(model: string, variant: ContextVariant) {
  const base = model.endsWith(EXTENDED_SUFFIX) ? model.slice(0, -EXTENDED_SUFFIX.length) : model

  return variant === ContextVariant.Extended ? base + EXTENDED_SUFFIX : base
}
