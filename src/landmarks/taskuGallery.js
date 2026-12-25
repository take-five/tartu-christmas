import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { roomsOf } from '../rooms/list.js'
import { flat } from './parts/building.js'
import { lettering } from './parts/lettering.js'

// Closed gallery from floor 2 of Tasku to Hotel Dorpat. The map has the place of its end at the hotel. The other end stands
// about 2.5 m from the one on the map, in the middle of the wall there. No photo of the gallery was found, so its look is a guess.
export const ids = [234992423]
/** The corners at Tasku are the first one and the last one. */
const RING = [[562.43, 159.27], [568.76, 155.29], [566.19, 153.72], [559.18, 158.13]]
const [SLAB, ROOF, EAVES] = [0.45, 2.7, 2.95]
const [STEEL, DARK, FLOOR, WHITE] = ['#59626a', '#262d33', '#77716a', '#d6d5cf'].map(rgb)
const [LAMP, SIGN] = [[2.2, 2.1, 1.8], [1.6, 1.5, 1.3]]

/** The way out to the gallery is the last door of the hall. */
const doorOf = () => {
  const [room] = roomsOf(30237695)
  return { room, door: room.doors.at(-1) }
}
const levelOf = ({ ground }) => {
  const { room, door } = doorOf()
  return room.floorAt(ground) + door.y
}
export const deck = (site) => ({ ring: RING, height: () => levelOf(site), flat: true })

/** The frame of the line from `a` to `b`, with its front on the right of a person who walks along it. */
function lineOf(a, b) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [x, z] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  return { ...wallFrame(a, [x, z], [-z, x]), length }
}

export function build(ctx, site) {
  const { far } = site
  const y = levelOf(site)
  const [a, b, c, d] = RING
  const [right, left] = [lineOf(a, b), lineOf(c, d)]
  for (const side of [right, left]) {
    const L = side.length
    ctx.plaster.box(side, 0, L, y - SLAB, y, -0.05, 0.05, STEEL, { back: true })
    ctx.plaster.box(side, 0, L, y + ROOF, y + EAVES, -0.05, 0.05, STEEL, { back: true })
    ctx.pane.poly([side.at(0, y), side.at(L, y), side.at(L, y + ROOF), side.at(0, y + ROOF)], [side.n[0], 0, side.n[1]], [1, 1, 1])
    const posts = far ? 2 : 6
    for (let k = 0; k <= posts; k++) ctx.metal.box(side, (L * k) / posts - 0.03, (L * k) / posts + 0.03, y, y + ROOF, -0.05, 0.05, STEEL, { back: true })
    if (!far) for (const h of [0.02, 1.05]) ctx.metal.box(side, 0, L, y + h, y + h + 0.05, -0.05, 0.04, STEEL, { back: true })
    ctx.colliders.push({ from: side.at(0, 0).filter((_, i) => i !== 1), to: side.at(L, 0).filter((_, i) => i !== 1), r: 0.08, y0: y - 1.2, y1: y + ROOF })
  }
  const at = (h) => RING.map(([x, z]) => [x, h, z])
  ctx.plaster.concave(at(y), [0, 1, 0], FLOOR)
  ctx.plaster.concave(at(y - SLAB), [0, -1, 0], STEEL)
  ctx.plaster.concave(at(y + ROOF), [0, -1, 0], WHITE)
  flat(ctx.snow, RING, y + EAVES, SNOW)
  const middle = lineOf([(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2])
  for (let s = 1.6; s < middle.length; s += 2.3) ctx.glow.poly([[-0.5, -0.06], [0.5, -0.06], [0.5, 0.06], [-0.5, 0.06]].map(([p, q]) => middle.at(s + p, y + ROOF - 0.01, q)), [0, -1, 0], LAMP)
  for (const t of [0.25, 0.75]) ctx.field.add(...middle.at(middle.length * t, y + 2.2), '#fff0d8', 5, 6)

  // The doors to the hotel are closed.
  const end = lineOf(c, b)
  const s = end.length / 2
  const box = (s0, s1, y0, y1, d0, d1, colour) => ctx.metal.box(end, s0, s1, y + y0, y + y1, d0, d1, colour, { back: true })
  box(0, end.length, 0, ROOF, 0, 0.04, WHITE)
  box(s - 0.95, s + 0.95, 0, 2.15, 0.04, 0.07, DARK)
  for (const side of [-1, 1]) {
    box(s + side * 0.47 - 0.42, s + side * 0.47 + 0.42, 0.06, 2.08, 0.07, 0.09, STEEL)
    box(s + side * 0.12 - 0.015, s + side * 0.12 + 0.015, 0.85, 1.35, 0.09, 0.13, WHITE)
  }
  if (!far) lettering(ctx.glow, end, 'HOTELL DORPAT', { s, y: y + 2.3, height: 0.2, width: 1.9, weight: 0.17, d: 0.04, depth: 0.02, colour: SIGN, sides: false })

  // The hall has a hole in the obstacle of the house at its door. Nobody walks through it below the gallery.
  const { door } = doorOf()
  const [p, q] = door.sides.map(({ out }) => out)
  ctx.colliders.push({ from: p, to: q, r: 0.1, y1: y - 1.2 })
}
