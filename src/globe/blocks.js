/** The side of a block, in metres. */
const SIDE = 32
/** Smaller meshes stay whole, in triangles. */
const SMALL = 4000
/** A mesh is drawn in at most this many pieces, because each one costs a draw call. */
const PIECES = 3
/** So few triangles between two pieces do not pay for a draw call. */
const FEW = 1200

/** The place on a curve through a square of 16 × 16 cells on which neighbours stay close together (Hilbert). */
function onCurve(x, y) {
  let d = 0
  for (let s = 8; s; s >>= 1) {
    const [rx, ry] = [x & s ? 1 : 0, y & s ? 1 : 0]
    d += s * s * ((3 * rx) ^ ry)
    if (ry) continue
    if (rx) [x, y] = [15 - x, 15 - y]
    ;[x, y] = [y, x]
  }
  return d
}

/**
 * Sorts the triangles of a mesh so that those of one place on the map stand together, and returns these blocks as { start, count, box },
 * in numbers of the index. The part of the index after `end` keeps its order.
 */
export function sortBlocks({ position, index }, end = index.length) {
  if (end < SMALL * 3) return null
  const blocks = new Map()
  let [west, north] = [Infinity, Infinity]
  for (let i = 0; i < position.length; i += 3) [west, north] = [Math.min(west, position[i]), Math.min(north, position[i + 2])]
  const cell = (v) => Math.min(15, Math.floor(v / SIDE))
  for (let i = 0; i < end; i += 3) {
    const middle = (k) => (position[index[i] * 3 + k] + position[index[i + 1] * 3 + k] + position[index[i + 2] * 3 + k]) / 3
    const id = onCurve(cell(middle(0) - west), cell(middle(2) - north))
    if (!blocks.has(id)) blocks.set(id, [])
    blocks.get(id).push(index[i], index[i + 1], index[i + 2])
  }
  let start = 0
  return [...blocks].sort(([a], [b]) => a - b).map(([, corners]) => {
    const box = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]
    for (const c of corners) for (let k = 0; k < 3; k++) {
      const v = position[c * 3 + k]
      box[0][k] = Math.min(box[0][k], v)
      box[1][k] = Math.max(box[1][k], v)
    }
    index.set(corners, start)
    const block = { start, count: corners.length, box }
    start += corners.length
    return block
  })
}

/** The pieces [start, end] of the index to draw: the blocks that isSeen(box) accepts and all after the last block, without the `gaps` [start, count]. */
export function piecesOf(blocks, isSeen, length, gaps = []) {
  const last = blocks.at(-1)
  const seen = blocks.filter(({ box }) => isSeen(box)).map(({ start, count }) => [start, start + count])
  if (last.start + last.count < length) seen.push([last.start + last.count, length])
  const pieces = []
  for (const [a, b] of seen) {
    if (pieces.length && a - pieces.at(-1)[1] <= FEW * 3) pieces.at(-1)[1] = b
    else pieces.push([a, b])
  }
  while (pieces.length > PIECES) {
    let i = 1
    for (let k = 2; k < pieces.length; k++) if (pieces[k][0] - pieces[k - 1][1] < pieces[i][0] - pieces[i - 1][1]) i = k
    pieces.splice(i - 1, 2, [pieces[i - 1][0], pieces[i][1]])
  }
  return gaps.reduce((all, [start, count]) => all.flatMap(([a, b]) => [[a, Math.min(b, start)], [Math.max(a, start + count), b]].filter(([from, to]) => from < to)), pieces)
}
