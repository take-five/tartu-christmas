import { TILE, keyOf } from '../tiles/grid.js'

/** The part of Tartu under the glass: from Kaarsild to the west end of the ruins, in metres of the map. */
export const CIRCLE = { x: -120, z: -20, radius: 420 }
/** The glass ball. Its middle is above the ground, so it leans in over the town. */
export const GLASS = { x: CIRCLE.x, y: 130, z: CIRCLE.z, radius: 440 }

/** Metres from the middle of the circle. */
export const outBy = (x, z) => Math.hypot(x - CIRCLE.x, z - CIRCLE.z)
export const isUnderGlass = (x, z) => outBy(x, z) < CIRCLE.radius

/** The outline in which the player walks. */
export const AREA = Array.from({ length: 96 }, (_, i) => {
  const a = (i / 96) * Math.PI * 2
  return [CIRCLE.x + Math.cos(a) * (CIRCLE.radius - 4), CIRCLE.z + Math.sin(a) * (CIRCLE.radius - 4)]
})

/** All tiles that the glass covers, as { key, tx, tz }. They stay loaded, so the ruins show from the river. */
export const TILES = (() => {
  const from = (c) => Math.floor((c - GLASS.radius) / TILE)
  const tiles = []
  for (let tz = from(CIRCLE.z); tz * TILE < CIRCLE.z + GLASS.radius; tz++) for (let tx = from(CIRCLE.x); tx * TILE < CIRCLE.x + GLASS.radius; tx++) {
    const beside = (t, c) => Math.max(t * TILE - c, c - (t + 1) * TILE, 0)
    // The ball is narrower at the height of the ground than in its middle.
    if (Math.hypot(beside(tx, CIRCLE.x), beside(tz, CIRCLE.z)) < CIRCLE.radius + 2) tiles.push({ key: keyOf(tx, tz), tx, tz })
  }
  return tiles
})()

/** The same tiles for a place, nearest first, with all details within `detail` metres. */
export function tilesFrom(x, z, detail) {
  return TILES.map((tile) => {
    const order = Math.hypot(Math.max(tile.tx * TILE - x, x - (tile.tx + 1) * TILE, 0), Math.max(tile.tz * TILE - z, z - (tile.tz + 1) * TILE, 0))
    return { ...tile, near: order < detail, order }
  }).sort((a, b) => a.order - b.order)
}
