export const TILE = 128
/** Fog hides everything beyond this many tiles. */
export const [NEAR_RING, FAR_RING] = [1, 3]
const MARGIN = 16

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
