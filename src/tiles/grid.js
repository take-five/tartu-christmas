export const TILE = 128
/** Fog hides everything beyond this many tiles. */
export const [NEAR_RING, FAR_RING] = [1, 3]
const MARGIN = 16
/** The farthest that a tile around the player reaches along x or z, in metres. */
export const FARTHEST = (FAR_RING + 1) * TILE + MARGIN

export const tileOf = (x, z) => [Math.floor(x / TILE), Math.floor(z / TILE)]
export const keyOf = (tx, tz) => `${tx},${tz}`

/** A tile and the eight around it, as [tx, tz]. */
export const neighbours = (tx, tz) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => [tx + i, tz + k]))

/** The tile under the player. It changes only 16 m behind a border, so a walk along a border does not load tiles again and again. */
export function centreTile(x, z, last) {
  if (last) {
    const beyond = (v, t) => v < t * TILE - MARGIN || v > (t + 1) * TILE + MARGIN
    if (!beyond(x, last[0]) && !beyond(z, last[1])) return last
  }
  return tileOf(x, z)
}

/** All tiles to show around the centre tile, nearest first: { key, tx, tz, near }. */
export function tilesAround([cx, cz]) {
  const tiles = []
  for (let dz = -FAR_RING; dz <= FAR_RING; dz++) {
    for (let dx = -FAR_RING; dx <= FAR_RING; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dz))
      tiles.push({ key: keyOf(cx + dx, cz + dz), tx: cx + dx, tz: cz + dz, near: ring <= NEAR_RING, order: ring * 100 + Math.hypot(dx, dz) })
    }
  }
  return tiles.sort((a, b) => a.order - b.order)
}

/** A tile stays, and keeps its detail, until the player is this much farther away than when it came, in metres. */
const KEEP = 16

/**
 * The same by distance, for a level that draws fewer tiles: all tiles within `view` metres, with detail within `detail`
 * metres. `last` is the result before, so that a step back does not load a tile again.
 */
export function tilesWithin(x, z, { view, detail }, last = []) {
  const before = new Map(last.map((tile) => [tile.key, tile]))
  const tiles = []
  const [cx, cz] = tileOf(x, z)
  const rings = Math.ceil((view + KEEP) / TILE)
  for (let tz = cz - rings; tz <= cz + rings; tz++) for (let tx = cx - rings; tx <= cx + rings; tx++) {
    const away = Math.hypot(Math.max(tx * TILE - x, x - (tx + 1) * TILE, 0), Math.max(tz * TILE - z, z - (tz + 1) * TILE, 0))
    const key = keyOf(tx, tz)
    const old = before.get(key)
    if (away < view + (old ? KEEP : 0)) tiles.push({ key, tx, tz, near: away < detail + (old?.near ? KEEP : 0), order: away })
  }
  return tiles.sort((a, b) => a.order - b.order)
}
