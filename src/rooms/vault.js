import { rgb } from '../geo/MeshBuilder.js'
import { COVER } from './covers.js'
import { sheet } from './sheet.js'

/** The curve is flatter than a circle, because the vault of a wide room is. */
const FLAT = 3
/** Smaller vaults from the side walls end this far below the top, in metres. */
const LOWER = 0.45
/** The arches hang below the vault. */
const HANG = 0.12
const DOWN = [0, -1, 0]
/** Corners along the curves. */
const ALONG = 36

const range = (points, k) => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))]
/** How high a curve is at x from -1 to 1, as a share of its rise, and the place of a height. */
const curve = (x) => Math.max(0, 1 - Math.abs(x) ** FLAT) ** (1 / FLAT)

/**
 * The form of a vault over a room with four walls: one wide curve from the left wall to the right one, with a smaller curve over
 * each part of the side walls. `vault` has `spring`, the height where the curves start, and `arches`, the arches of brick
 * across the room, each from one distance behind the front wall to another.
 */
export function formOf({ plan, height, vault: { spring, arches } }) {
  const [[u0, u1], [v0, v1]] = [range(plan, 0), range(plan, 1)]
  const wide = (u) => spring + (height - spring) * curve((2 * u - u0 - u1) / (u1 - u0))
  const ends = [v0, ...arches.flat(), v1]
  const bays = ends.flatMap((from, i) => (i % 2 || ends[i + 1] - from < 0.5 ? [] : [[from, ends[i + 1]]]))
  const side = ([from, to], v) => spring + (height - LOWER - spring) * curve((2 * v - from - to) / (to - from))
  return { u0, u1, v0, v1, wide, bays, side }
}

/** The height of the ceiling at a place, without the arches. */
export function ceilingAt(room, u, v) {
  if (!room.vault) return room.height
  const { wide, bays, side } = formOf(room)
  const bay = bays.find(([from, to]) => v >= from && v <= to)
  return Math.max(wide(u), bay ? side(bay, v) : 0)
}

export function drawVault(builder, room, floor) {
  const { u0, u1, v0, v1, wide, bays, side } = formOf(room)
  const { spring, arches, brick = '#9c6547' } = room.vault
  const colour = rgb(room.colours.ceiling)
  const middle = (u0 + u1) / 2
  const half = (u1 - u0) / 2
  /** More corners near the walls, where the curve is steep. */
  const across = (i) => middle - half * Math.cos(i * Math.PI)
  const at = (u, v, y) => {
    const [x, z] = room.frame.at(u, v)
    return [x, floor + y, z]
  }
  builder.surface = COVER.plaster
  const web = (columns, rows, place, height) => sheet(builder, columns, rows, { at: (i, j) => at(...place(i, j), height(...place(i, j))), uv: place, n: DOWN, isFlat: false }, colour)
  for (const bay of bays) {
    const [from, to] = bay
    const centre = (from + to) / 2
    const low = (u, v) => side(bay, v)
    /** How far from the middle of the room the small curve at v meets the wide one. */
    const meets = (v) => half * curve(Math.min(1, (side(bay, v) - spring) / (room.height - spring)))
    const inner = meets(centre)
    web(ALONG, 1, (i, j) => [middle - inner * Math.cos(i * Math.PI), from + (to - from) * j], wide)
    for (const left of [-1, 1]) for (const [end, near] of [[from, -1], [to, 1]]) {
      // Both parts have the same corners where they meet, so that there is no gap between them.
      const line = (i) => centre + near * ((to - from) / 2) * Math.cos((i * Math.PI) / 2)
      const edge = (i) => middle + left * meets(line(i))
      web(ALONG / 2, 3, (i, j) => [edge(i), line(i) + (end - line(i)) * j], wide)
      web(ALONG / 2, 3, (i, j) => [edge(i) + (middle + left * half - edge(i)) * j, line(i)], low)
    }
  }
  builder.surface = COVER.brick
  const red = rgb(brick)
  // The length along the curve, so that all bricks have one size.
  const long = [0]
  for (let k = 1; k <= ALONG; k++) long.push(long[k - 1] + Math.hypot(across(k / ALONG) - across((k - 1) / ALONG), wide(across(k / ALONG)) - wide(across((k - 1) / ALONG))))
  for (const [from, to] of arches) {
    const lower = (i) => wide(across(i)) - HANG
    const s = (i) => long[Math.round(i * ALONG)]
    sheet(builder, ALONG, 1, { at: (i, j) => at(across(i), from + (to - from) * j, lower(i)), uv: (i, j) => [s(i), (to - from) * j], n: DOWN, isFlat: false }, red)
    for (const [v, way] of [[from, -1], [to, 1]]) if (v > v0 + 0.01 && v < v1 - 0.01) {
      const { into } = room.frame
      sheet(builder, ALONG, 1, { at: (i, j) => at(across(i), v, lower(i) + HANG * 1.5 * j), uv: (i, j) => [s(i), HANG * 1.5 * j], n: [into[0] * way, 0, into[1] * way] }, red)
    }
  }
  builder.surface = COVER.plain
}
