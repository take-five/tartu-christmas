import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { REVEAL } from '../city/facade.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { shopSeed } from '../city/facade/shopKinds.js'
import { leafPanes } from './leaf.js'
import { nearestOn } from './hollow.js'

/** The glass and the closed door lie this far behind the wall, in metres. */
export const GLASS = REVEAL
const [FRAME, FOOT] = [0.07, 0.4]
/** The wood texture is dark, and doors are painted. */
const DOOR_LIGHT = 1.9
/** Glass with this light shows a shop from the street, as the other windows of the city do. */
const SHOP = 1.15

/** An opening this far from the outline of a house is in another house of the same room. */
const ELSEWHERE = 1

/** The openings of a room in the drawn outline of its house, in the form of passages: each one is a hole from the foot of the wall to `top`. */
export function measuredOpenings(room, ring, ground) {
  const floor = room.floorAt(ground)
  return room.openings.filter(({ middle }) => nearestOn(ring, middle).d < ELSEWHERE).map((opening) => {
    const { i } = nearestOn(ring, opening.middle)
    const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
    const corners = opening.sides.map(({ out }) => nearestOn([a, b], out).at)
    return { room, opening, floor, ends: [{ i, corners }], top: floor + opening.y + opening.h }
  })
}

/**
 * The part of a doorway or window that belongs to the street. The tile always has the wall below it and the frame.
 * It also has a picture of the closed front, as a figure that the page leaves out while it draws the room, see Rooms.js.
 * `foot` is the lower end of the wall below an opening of an upper floor.
 */
export function addOpening(ctx, { room, opening, floor, ends: [{ corners: [left, right] }], top }, { ground, colour, near, foot }) {
  // A wall from data/fronts draws its own openings, see describedWall.js.
  if (room.isDescribed) return
  const w = Math.hypot(right[0] - left[0], right[1] - left[1])
  const { into } = opening.frame
  const wall = wallFrame(left, [(right[0] - left[0]) / w, (right[1] - left[1]) / w], into.map((v) => -v))
  const out = [-into[0], 0, -into[1]]
  const quad = (s0, s1, y0, y1, d) => [wall.at(s0, y0, d), wall.at(s1, y0, d), wall.at(s1, y1, d), wall.at(s0, y1, d)]
  const sill = floor + opening.y
  const frame = rgb(room.colours.frame)
  const low = foot ?? Math.min(...[left, right].map((p) => ground(...p))) - FOOT

  ctx.plaster.surface = surfaceValue(SURFACE.plaster)
  ctx.plaster.poly(quad(0, w, low, sill, 0), out, colour)
  if (near) for (const box of [[-FRAME, 0, sill, top + FRAME], [w, w + FRAME, sill, top + FRAME], [0, w, top, top + FRAME]]) ctx.paint.box(wall, ...box, 0, 0.03, frame)
  if (near && !opening.door) ctx.paint.box(wall, -FRAME, w + FRAME, sill - FRAME, sill, 0, 0.08, frame)
  const [x, , z] = wall.at(w / 2, 0, 1.5)
  if (foot === undefined) ctx.field.add(x, ground(x, z) + 1.5, z, '#ffb060', 1.9, 6)

  asFigure(ctx, room, wall.at(w / 2, 0), () => {
    const jamb = colour.map((c) => c * 0.8)
    for (const [s, side] of [[0, 1], [w, -1]]) ctx.plaster.poly([wall.at(s, sill, 0), wall.at(s, sill, -GLASS), wall.at(s, top, -GLASS), wall.at(s, top, 0)], [wall.r[0] * side, 0, wall.r[1] * side], jamb)
    for (const [y, up] of [[sill, 1], [top, -1]]) ctx.plaster.poly([wall.at(0, y, 0), wall.at(w, y, 0), wall.at(w, y, -GLASS), wall.at(0, y, -GLASS)], [0, up, 0], jamb)
    const glass = ([s0, s1, y0, y1], d) => ctx.window.poly(quad(s0, s1, sill + y0, sill + y1, d), out, [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [s1 - s0, y1 - y0, room.hall ? shopSeed('hall', 0.4, true) : 0.4, SHOP])
    if (!opening.door) return glass([0, w, 0, opening.h], -GLASS)
    ctx.wood.poly(quad(0, w, sill, top, -GLASS), out, rgb(opening.colour).map((c) => c * DOOR_LIGHT))
    for (const pane of leafPanes(opening)) glass(pane, 0.02 - GLASS)
  })
}

/**
 * The wall between two houses with a room in both. `draw(s0, s1)` makes a part of it. The part at one of the `crossings` of the
 * room is a figure that the page leaves out while it draws the room, in the same way as a closed front.
 */
export function wallAcross(ctx, wall, rooms, draw) {
  const [x0, y, z0] = wall.at(0, 0)
  let s = 0
  for (const [room, gap] of rooms.flatMap((room) => (room.crossings ?? []).map((gap) => [room, gap]))) {
    const places = gap.map((p) => room.frame.at(...p)).map(([x, z]) => [(x - x0) * wall.r[0] + (z - z0) * wall.r[1], (x - x0) * wall.n[0] + (z - z0) * wall.n[1]])
    if (places.some(([along, off]) => Math.abs(off) > 0.3 || along < 0 || along > wall.length)) continue
    const [a, b] = places.map(([along]) => along).sort((p, q) => p - q)
    draw(s, a)
    asFigure(ctx, room, wall.at((a + b) / 2, y), () => draw(a, b))
    s = b
  }
  draw(s, wall.length)
}

/** Notes which triangles `draw` adds, in the form that Tiles.js leaves out for the statues. */
export function asFigure(ctx, room, [x, y, z], draw) {
  const before = Object.entries(ctx.builders).map(([name, builder]) => [name, builder, builder.index.length])
  draw()
  const spans = Object.fromEntries(before.filter(([, { index }, start]) => index.length > start).map(([name, { index }, start]) => [name, [start, index.length - start]]))
  // Only a tile can leave them out, and a tool that draws one house has no list.
  ctx.figures?.push({ room: room.name, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], spans })
}
