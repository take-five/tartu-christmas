const BASE = 90
const ALPHABET = Array.from({ length: BASE + 3 }, (_, i) => i + 35).filter((c) => c !== 92).slice(0, BASE).map((c) => String.fromCharCode(c))

/** Text for a square grid of whole numbers with `nodes` in a row. The other direction of `unpack` in src/town/heights.js. */
export function packHeights(grid, nodes) {
  let out = ''
  for (let k = 0, i = 0; k < nodes; k++) for (let c = 0; c < nodes; c++, i++) {
    const rest = grid[i] - (c ? grid[i - 1] : 0) - (k ? grid[i - nodes] : 0) + (c && k ? grid[i - nodes - 1] : 0)
    const n = rest < 0 ? -2 * rest - 1 : 2 * rest
    out += n < BASE ? ALPHABET[n] : `~${ALPHABET[Math.floor(n / BASE / BASE)]}${ALPHABET[Math.floor(n / BASE) % BASE]}${ALPHABET[n % BASE]}`
  }
  return out
}
