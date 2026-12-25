// A cell of the light has 4 bytes for its colour and 4 for its direction. Half floats would need twice as much.

/** Exponents of the format RGB9_E5 begin at this one. */
const LOWEST = -15
const SCALES = Array.from({ length: 32 }, (_, i) => 2 ** (9 - (i + LOWEST)))

/** Three numbers of 9 bits with one exponent, as in the format RGB9_E5 of WebGL. Light can be brighter than 1, and steps are at most 1/256 of the strongest colour. */
export function packColour(r, g, b) {
  const most = Math.max(r, g, b)
  if (!(most > 0)) return 0
  let i = Math.max(0, Math.min(31, Math.floor(Math.log2(most)) + 1 - LOWEST))
  if (Math.round(most * SCALES[i]) > 511 && i < 31) i++
  const part = (v) => Math.min(511, Math.round(v * SCALES[i]))
  return ((i << 27) | (part(b) << 18) | (part(g) << 9) | part(r)) >>> 0
}

export const unpackColour = (v) => [v & 511, (v >>> 9) & 511, (v >>> 18) & 511].map((part) => part / SCALES[v >>> 27])

/** A part of a direction, from -1 to 1, as a whole number from -127 to 127. */
export const packPart = (v) => Math.round(v * 127)
