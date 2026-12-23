// The knitting pattern of the mitten, stitch by stitch. The design is our own. The star with eight petals, the zigzag
// and the braid at the edge are motifs that many Estonian mittens share.

/** Stitches around the hand and rows from the edge to the tip. The rows of the thumb come after those of the hand. */
export const [AROUND, ROWS, THUMB] = [64, 76, 24]
const CUFF = 24
export const YARNS = { r: '#8e1b24', w: '#e4dccb', b: '#22315a', y: '#c99632' }

const repeat = (v, n) => ((v % n) + n) % n

/** Eight petals in a square of 16 stitches, with a small cross in each corner. */
function star(x, y) {
  const [dx, dy] = [Math.abs(repeat(x, 16) - 8), Math.abs(repeat(y, 16) - 8)]
  const [long, short] = [Math.max(dx, dy), Math.min(dx, dy)]
  if (short >= 1 && short < long && short <= 8 - long) return 'w'
  if (long === 8 && short <= 1) return 'y'
  return long === 8 && short >= 7 ? 'w' : 'r'
}

function cuff(x, y) {
  // The braid at the edge has slanted stitches in two colours.
  if (y < 3) return repeat(x + y, 4) < 2 ? 'w' : 'b'
  if (y === 3 || y === 4 || y === 19 || y === 20) return 'y'
  if (y > 20) return repeat(x + (y === 22 ? 1 : 0), 2) ? 'w' : 'r'
  const tooth = Math.abs(repeat(x, 8) - 4)
  const middle = Math.abs(y - 12)
  if (Math.abs(middle - tooth) <= 0.5 || Math.abs(middle - tooth - 3) <= 0.5) return 'w'
  return middle + tooth <= 1 ? 'y' : 'b'
}

/** The yarn of a stitch: a key of YARNS. */
export function yarnAt(x, y) {
  if (y >= ROWS) return repeat(x, 4) === repeat(y, 8) >> 1 ? 'w' : 'r'
  if (y < CUFF) return cuff(x, y)
  // One line of light stitches runs along each side up to the tip.
  const side = repeat(x, AROUND / 2)
  if (side === 0) return y % 2 ? 'w' : 'b'
  return star(x, y - CUFF)
}
