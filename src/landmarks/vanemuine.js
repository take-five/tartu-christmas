import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { columnAt, curtain, face, flatRoof, footing, frontFrame, pane, punched, rectangle } from './parts/building.js'

// Vanemuine theatre from 1967 on a slope: a white foyer with tall windows, a
// curved roof over the hall, a stage tower and brick wings on both sides.
// Heights count from the lowest ground, because the ground rises 5 m along the building.
export const ids = [30229939]
const WHITE = rgb('#d6d2c6')
const TOWER = rgb('#b9b5a6')
const BRICK = rgb('#c2764e')
const COPPER = rgb('#77807c')
const DARK = rgb('#454b4d')

// [s0, s1, depth0, depth1, roof] of each block, from the 3D building model.
const WINGS = [
  [-11.7, 0, 19.7, 45, 17.8],
  [-11.6, -2.4, 45, 78.8, 18.1],
  [-2.4, 10.4, 45, 73, 20.1],
  [-2.3, 32, 73, 89.2, 20.4],
  [32, 58.6, 46, 74.8, 18],
]
const LOW = [[-25.2, -11.6, 72.9, 79.2, 9.7], [58.6, 69.2, 47.8, 73, 4.6]]
const FOYER = 12.9
const HALL = [9.6, 32, 5, 48]
const [HALL_WALL, HALL_TOP, STAGE] = [20.4, 22.7, 31.3]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far } = site
  const random = rng(ids[0])
  const front = frontFrame(site.ring, 5)
  const { low } = footing(site)
  const groundAt = (wall) => Math.max(...[0, 0.5, 1].map((t) => {
    const [x, , z] = wall.at(wall.length * t, 0, 0.5)
    return site.ground(x, z)
  }))
  const walls = ([s0, s1, p0, p1]) => {
    const ring = rectangle(front, s0, s1, p0, p1)
    return { ring, list: ring.map((_, i) => wallOf(ring, i)) }
  }
  const plain = (block, y0, y1, colour) => {
    const { ring, list } = walls(block)
    for (const wall of list) face(ctx.plaster, wall, 0, wall.length, y0, y1, colour)
    return { ring, list }
  }

  for (const block of WINGS) wing(block)
  for (const block of LOW) {
    const { ring, list } = walls(block)
    for (const wall of list) punched(ctx, wall, { y0: low - 0.4, y1: low + block[4] - 0.3, floors: 1, bay: 3, width: 1.8, height: 1.3, sill: block[4] - 2.2, random, lit: 0.3, colour: WHITE, far })
    flatRoof(ctx, ring, low + block[4] - 0.3, WHITE, { rim: 0.3 })
  }

  // Side foyers beside the hall, with windows between upright fins.
  for (const block of [[0, 9.6, 19.7, 45, FOYER], [32, 36.4, 19.7, 39.5, FOYER]]) {
    const { ring } = plain(block, low - 0.4, low + FOYER - 0.3, WHITE)
    flatRoof(ctx, ring, low + FOYER - 0.3, WHITE, { rim: 0.3 })
  }
  const foyer = walls([0, 40.5, 0, 19.7])
  const floor = groundAt(foyer.list[0])
  foyer.list.forEach((wall, i) => {
    face(ctx.plaster, wall, 0, wall.length, low - 0.4, low + FOYER - 0.3, WHITE)
    if (i === 0) entrance(wall)
    else if (i % 2 && !far) for (let s = 0.8; s < wall.length; s += 1.55) ctx.plaster.box(wall, s - 0.13, s + 0.13, low, low + FOYER - 0.5, 0, 0.55, WHITE)
    if (i % 2) for (const s of [4, 10, 16]) ctx.field.add(...wall.at(s, floor + 1.5, 2.6), '#fff0d8', 16, 13)
  })
  flatRoof(ctx, foyer.ring, low + FOYER - 0.3, WHITE, { rim: 0.3, over: 0.6 })

  hall()
  const stage = plain([10.4, 30.1, 48, 73], low + 15, low + STAGE - 0.4, TOWER)
  for (const wall of stage.list) {
    // A dark band of small openings under the thin roof.
    face(ctx.plaster, wall, 1, wall.length - 1, low + STAGE - 1.9, low + STAGE - 1.0, DARK, 0.03)
    if (!far) for (let s = 1; s < wall.length; s += 1.2) ctx.plaster.box(wall, s - 0.1, s + 0.1, low + STAGE - 1.95, low + STAGE - 0.95, 0, 0.14, TOWER)
    ctx.field.add(...wall.at(wall.length / 2, low + 24.5, 7), '#ffe2ba', 45, 19)
  }
  flatRoof(ctx, stage.ring, low + STAGE - 0.4, COPPER, { rim: 0.2, over: 0.7 })

  /** Brick above a light ground floor that has large windows. */
  function wing([s0, s1, p0, p1, height]) {
    const { ring, list } = walls([s0, s1, p0, p1])
    for (const wall of list) {
      const L = wall.length
      const g = groundAt(wall)
      const split = Math.min(g + 4.4, low + height - 4)
      const top = low + height - 0.4
      face(ctx.plaster, wall, 0, L, low - 0.4, g + 0.4, DARK)
      punched(ctx, wall, { y0: g + 0.4, y1: split, floors: 1, bay: 3.4, width: 2.1, height: Math.min(2.4, split - g - 1.4), sill: 0.6, random, lit: 0.5, colour: WHITE, far })
      punched(ctx, wall, { y0: split, y1: top, floors: 2, bay: 4.2, width: 1.1, height: 1.7, sill: 1.6, random, lit: 0.3, colour: BRICK, far, skip: (f, k, bays) => bays > 5 && k > 1 && k < bays - 2 })
      if (!far) ctx.plaster.box(wall, 0, L, split - 0.12, split + 0.12, 0, 0.12, WHITE)
      for (const t of [0.2, 0.5, 0.8]) ctx.field.add(...wall.at(L * t, g + 5.5, 5), '#ffe2ba', 26, 16)
    }
    flatRoof(ctx, ring, low + height - 0.4, COPPER, { rim: 0.4, over: 0.4 })
  }

  /** Eight pairs of tall windows above a long canopy on thin posts. */
  function entrance(wall) {
    const L = wall.length
    const [y0, y1] = [floor + 4.2, low + FOYER - 1.3]
    curtain(ctx, wall, { s0: 1.5, s1: L - 1.5, y0: floor + 0.15, y1: floor + 3.1, floors: 1, spandrel: 0, bay: 2.1, random, lit: 0.95, levels: [0.6, 0.9], run: 6, colour: DARK, far, d: 0.03 })
    const step = (L - 3) / 8
    for (let k = 0; k < 8; k++) {
      const s = 1.5 + (k + 0.5) * step
      const level = random.range(0.65, 0.9)
      pane(ctx, wall, s - step / 2, s + step / 2, y0, y1, 0.02 + random() * 0.01, level, 0.03)
      if (far) continue
      ctx.metal.box(wall, s - 0.05, s + 0.05, y0, y1, 0, 0.12, DARK)
      for (const t of [0.3, 0.36]) ctx.metal.box(wall, s - step / 2, s + step / 2, y0 + (y1 - y0) * t - 0.04, y0 + (y1 - y0) * t + 0.04, 0, 0.12, DARK)
    }
    for (let k = 0; k <= 8; k++) ctx.plaster.box(wall, 1.5 + k * step - 0.2, 1.5 + k * step + 0.2, y0 - 0.3, y1 + 0.2, 0, 0.7, WHITE)
    const [c0, c1, reach] = [-1.5, L + 1.5, 4.2]
    ctx.plaster.box(wall, c0, c1, floor + 3.3, floor + 3.65, 0, reach, WHITE)
    ctx.snow.box(wall, c0 + 0.1, c1 - 0.1, floor + 3.65, floor + 3.8, 0, reach - 0.1, SNOW)
    for (let s = 0; s <= L + 0.1; s += L / 9) {
      const [x, , z] = wall.at(s, 0, reach - 0.6)
      columnAt(ctx.metal, [x, site.ground(x, z) - 0.3, z], floor + 3.3, 0.07, WHITE, far ? 4 : 8)
      ctx.colliders.push({ x, z, r: 0.2 })
      ctx.field.add(...wall.at(s, floor + 2.7, 2), '#ffdcae', 9, 9)
      ctx.field.add(...wall.at(s, floor + 7.5, 2.4), '#ffe6c4', 8, 9)
    }
  }

  /** Walls of the hall and a copper roof that is a shallow arc across the building, as in the laser scan. */
  function hall() {
    const [s0, s1, p0, p1] = HALL
    const { list } = plain(HALL, low + FOYER - 0.4, low + HALL_WALL, WHITE)
    const parts = far ? 6 : 14
    const y = (t) => low + HALL_WALL + (HALL_TOP - HALL_WALL) * (1 - (2 * t - 1) ** 2)
    const at = (t, p) => front.at(s0 + (s1 - s0) * t, y(t), -p)
    for (let k = 0; k < parts; k++) {
      const [a, b] = [k / parts, (k + 1) / parts]
      const tilt = -(y(b) - y(a)) / ((s1 - s0) / parts)
      const l = Math.hypot(1, tilt)
      ctx.snow.poly([at(a, p0), at(b, p0), at(b, p1), at(a, p1)], [(front.r[0] * tilt) / l, 1 / l, (front.r[1] * tilt) / l], SNOW)
      for (const [p, sign] of [[p0, 1], [p1, -1]]) {
        const foot = (t) => front.at(s0 + (s1 - s0) * t, low + HALL_WALL - 0.1, -p)
        ctx.metal.poly([foot(a), foot(b), at(b, p), at(a, p)], [front.n[0] * sign, 0, front.n[1] * sign], COPPER)
      }
    }
    ctx.metal.box(list[0], -0.3, list[0].length + 0.3, low + HALL_WALL - 0.15, low + HALL_WALL + 0.1, 0, 0.4, COPPER)
  }
}
