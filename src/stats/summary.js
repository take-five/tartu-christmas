const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? null

/** The middle value, and the one that 1 of 20 values exceeds. Both are null without values. */
export function spread(values) {
  const sorted = [...values].sort((a, b) => a - b)
  return { middle: at(sorted, 0.5), slow: at(sorted, 0.95) }
}

/** `gaps` are the times between pictures in milliseconds. */
export const perSecond = (gaps) => (gaps.length ? (1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0) : null)

export const shown = (value, digits = 1) => (value === null || value === undefined ? '-' : value.toFixed(digits))
export const thousands = (value) => `${Math.round(value / 1000)}k`
