import { faceNormal } from '../city/building.js'
import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { gable } from '../city/facade.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { SNOW, axisFrame, bars, finial, inset, loft, lowest, plain } from './masonry.js'
import { plainSeed } from './parts/building.js'
import { ahead, eightAt, eightSpire, eightWalls, sidesOf } from './parts/church.js'

/**
 * Maarja kirik as it is in 2026. The tower and the front were rebuilt in grey and white by 2024. The hall behind them still
 * has its old red plaster and its old roof, because the money for a new roof is not collected yet. The floodlight is a guess.
 */
export const ids = [136279272]

const GREY = rgb('#a9acb8')
const WHITE = rgb('#eceae6')
const PLINTH = rgb('#7c808a')
const RED = rgb('#b0706a')
const RIM = rgb('#ddd6cc')
const CONCRETE = rgb('#98938b')
const SPIRE = rgb('#59606a')
const OLD_ROOF = rgb('#54514f')
const FRAME = rgb('#e4e2dc')
const OLD_FRAME = rgb('#4c4642')
const OAK = rgb('#99603a')
const SHUTTER = rgb('#4a2f26')
const IRON = rgb('#25282b')
const GOLD = rgb('#e6b450')

// Metres from the front to the altar (s) and to the left of the axis (d). The outline is from the map and the hall from the
// laser scan. The scan is older than the tower, and the tower is measured in a photo and set to the 55 m in the news.
const BLOCK = { s1: 9.3, half: 10.55, frieze: 11.6, cornice: 13.7, top: 15.6 }
const HALL = { s1: 50.8, half: 10.3, eave: 9.7, ridge: 13.8 }
const TOWER = { s: 4.6, base: 17.2, belfry: 25.3, cornice: 33, top: 35, lantern: 38.1, tip: 51.8 }

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const base = 27.4
  const frame = axisFrame([-347.05, 402.05], [0.4657, 0.885], base)
  const c = { ctx, near: !site.far, random: rng(site.id), low: lowest(site) - base, frame, base, ...sidesOf(frame) }
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.3)
  block(c)
  portal(c)
  tower(c)
  ctx.plaster.surface = surfaceValue(SURFACE.peeling, 0.6)
  ctx.roof.surface = surfaceValue(ROOF.sheet, 0.7)
  hall(c)
  ctx.plaster.surface = 0
  ctx.roof.surface = 0
  floodlights(c)
}

/** High window with a round top, in a white surround. */
function arched({ ctx, near, random }, wall, s, y, w, h, { light, frame = FRAME, rim = WHITE, width = 0.2, rows = 5 }) {
  const o = { s, y, w, h, kind: 'round' }
  inset(ctx, wall, o, { light, rim, width, depth: 0.1, seed: plainSeed(random, false), near })
  if (near) bars(ctx, wall, o, frame, 4, rows, 0.06)
}

/** Bands that go around a wall one above the other. Each is [y0, y1, how far it stands out]. The last one carries snow. */
function bands({ ctx, near }, wall, half, rows) {
  for (const [y0, y1, d] of near ? rows : rows.slice(-1)) ctx.plaster.box(wall, -half - d, half + d, y0, y1, 0, d, WHITE, { topColour: SNOW })
}

/** The four walls around a place on the axis. Along each of them 0 is the middle. */
const around = (c, s, r0, r1 = r0) => [[c.front, 0, r0 - s, r1], [c.back, 0, s + r0, r1], [c.left, s, r1, r0], [c.right, -s, r1, r0]].map(([side, m, out, half]) => ({ half, wall: { ...side, at: (u, y, d = 0) => side.at(m + u, y, out + d) } }))

/** The wide front part, with pilasters on its corners. */
function block(c) {
  const { ctx, near, low, frame } = c
  const { s1, half, frieze, cornice, top } = BLOCK
  around(c, s1 / 2, s1 / 2, half).forEach(({ wall, half: h }, i) => {
    plain(ctx.plaster, wall, -h, h, i === 1 ? HALL.eave - 0.5 : low, frieze, GREY)
    plain(ctx.plaster, wall, -h, h, frieze, top, WHITE)
    bands(c, wall, h, [[frieze - 0.25, frieze, 0.3], [12.5, 12.7, 0.25], [cornice - 0.45, cornice, 0.35], [cornice, cornice + 0.3, 0.75]])
    bands(c, wall, h, [[top - 0.2, top, 0.15]])
    if (i === 1) return
    plain(ctx.plaster, wall, -h, h, low, 0.7, PLINTH, 0.12)
    for (const e of [-1, 1]) {
      const m = e * (h - 0.7)
      ctx.plaster.box(wall, m - 0.7, m + 0.7, 0.7, frieze - 0.25, 0, 0.22, WHITE)
      if (near) ctx.plaster.box(wall, m - 0.8, m + 0.8, 0.7, 1.1, 0, 0.32, WHITE)
    }
    for (const m of i ? [0] : [-6.1, 6.1]) arched(c, wall, m, 2.4, 1.9, 4.1, { light: 0.62 })
    if (i) ctx.plaster.box(wall, -1.3, 1.3, 8.7, 9.9, 0, 0.06, WHITE)
  })
  ctx.snow.poly([[0, -half], [s1, -half], [s1, half], [0, half]].map(([s, d]) => frame.at(s, top, d)), [0, 1, 0], SNOW)
}

/** Door between two pilasters with a pediment, two lanterns and steps. */
function portal({ ctx, near, low, random, front }) {
  const [half, y] = [2.7, 0.8]
  for (const e of [-1, 1]) ctx.plaster.box(front, e * 2.05 - 0.55, e * 2.05 + 0.55, 0, 7.6, 0, 0.45, WHITE)
  ctx.plaster.box(front, -half, half, 7.6, 8.6, 0, 0.5, WHITE)
  ctx.plaster.box(front, -half - 0.25, half + 0.25, 8.6, 8.85, 0, 0.8, WHITE)
  gable(ctx, front, 0, half * 2 + 0.5, 8.85, 1.1, 0.75, GREY, WHITE)
  inset(ctx, front, { s: 0, y: 5, w: 2.1, h: 2.3 }, { light: 0.75, rim: WHITE, width: 0.3, depth: 0.08, seed: plainSeed(random, false), near })
  inset(ctx, front, { s: 0, y, w: 2.3, h: 4 }, { fill: OAK, builder: ctx.wood, near })
  if (near) {
    bars(ctx, front, { s: 0, y: 5, w: 2.1, h: 2.3 }, FRAME, 4, 4, 0.06)
    ctx.wood.box(front, -0.04, 0.04, y, y + 4, 0.03, 0.1, SHUTTER)
    for (const s of [-0.85, -0.32, 0.32, 0.85]) for (let k = 0; k < 4; k++) ctx.wood.box(front, s - 0.19, s + 0.19, y + 0.25 + k * 0.95, y + 0.98 + k * 0.95, 0.03, 0.08, OAK)
  }
  const count = near ? 5 : 1
  for (let k = 0; k < count; k++) ctx.paint.box(front, -4.2, 4.2, low, y - (k * 0.8) / count, 0, 1.2 + k * 0.34, CONCRETE, { topColour: SNOW })
  for (const s of [-2.05, 2.05]) {
    ctx.metal.box(front, s - 0.03, s + 0.03, 4.1, 4.16, 0.45, 0.95, IRON)
    ctx.metal.box(front, s - 0.18, s + 0.18, 4.75, 4.85, 0.75, 1.1, IRON, { topColour: SNOW })
    ctx.bulbs.add(...front.at(s, 4.48, 0.92), [2.2, 1.7, 1], 0.2)
    ctx.field.add(...front.at(s, 4.3, 1.5), '#ffcf96', 5, 9)
  }
}

function tower(c) {
  const { ctx, near, frame, base, front } = c
  const { s, base: foot, belfry, cornice, top, lantern, tip } = TOWER
  for (const { wall, half } of around(c, s, 4.05)) {
    plain(ctx.plaster, wall, -half, half, BLOCK.cornice, foot, GREY)
    bands(c, wall, half, [[foot - 0.15, foot, 0.06]])
  }
  for (const [y0, y1, r, open] of [[foot, belfry, 3.7, false], [belfry, top, 3.35, true]]) {
    for (const { wall, half } of around(c, s, r)) {
      plain(ctx.plaster, wall, -half, half, y0, y1, GREY)
      for (const e of [-1, 1]) {
        const m = e * (half - 0.55)
        ctx.plaster.box(wall, m - 0.55, m + 0.55, y0, y1 - (open ? 2 : 1), 0, 0.16, WHITE)
      }
      if (near) ctx.plaster.box(wall, -half, half, y0, y0 + 0.5, 0, 0.2, WHITE)
      if (open) {
        const o = { s: 0, y: 26.6, w: 2, h: 3.3, kind: 'round' }
        inset(ctx, wall, o, { fill: SHUTTER, rim: WHITE, width: 0.35, depth: 0.12, near })
        if (near) for (let y = 26.8; y < 29.9; y += 0.3) ctx.wood.box(wall, -0.95, 0.95, y, y + 0.08, 0.03, 0.12, OAK)
        bands(c, wall, half, [[cornice - 0.6, cornice, 0.25], [cornice, cornice + 0.25, 0.4], [cornice + 0.6, cornice + 0.95, 0.7]])
        plain(ctx.plaster, wall, -half, half, cornice - 0.6, top, WHITE, 0.02)
      } else {
        arched(c, wall, 0, 18.5, 1.5, 2.9, { light: 0.5, rim: WHITE, width: 0.32, rows: 4 })
        bands(c, wall, half, [[y1 - 1.1, y1 - 0.9, 0.2], [y1 - 0.45, y1 - 0.2, 0.35], [y1 - 0.2, y1, 0.65]])
      }
    }
  }
  ctx.snow.poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => frame.at(s + a * 3.35, top, b * 3.35)), [0, 1, 0], SNOW)
  for (const wall of eightWalls(frame, s, 0, 2.35)) {
    plain(ctx.plaster, wall, 0, wall.length, top, lantern, WHITE)
    if (near) plain(ctx.plaster, wall, 0.4, wall.length - 0.4, top + 0.6, lantern - 0.6, GREY, 0.02)
  }
  const ring = (r, y) => eightAt(frame, s, 0, r, y)
  loft(ctx.plaster, [ring(2.35, lantern), ring(2.8, lantern + 0.3), ring(2.8, lantern + 0.6)], WHITE)
  loft(ctx.paint, [ring(2.85, lantern + 0.6), ring(1.6, lantern + 1)], SPIRE)
  eightSpire(ctx.paint, frame, s, 0, 1.6, lantern + 1, tip, SPIRE)

  const [x, , z] = frame.at(s, 0, 0)
  finial(ctx, x, base + tip - 0.15, z, 0.38, 0)
  // Weathercock, a flat gilded shape that is seen from both sides.
  const cock = [[-0.75, 0.55], [-0.35, 0.15], [0.2, 0.1], [0.5, 0.5], [0.72, 0.85], [0.45, 1.15], [0.25, 0.75], [-0.25, 0.6], [-0.55, 1.05]]
  ctx.metal.box(front, -0.04, 0.04, tip + 0.5, tip + 2.1, -s - 0.04, -s + 0.04, GOLD, { back: true })
  for (const e of [-1, 1]) for (let i = 1; i < cock.length - 1; i++) {
    ctx.metal.poly([[-0.05, 0.5], cock[i], cock[i + 1]].map(([u, y]) => front.at(u, tip + 2 + y, -s)), [front.n[0] * e, 0, front.n[1] * e], GOLD)
  }
}

/** The hall in its old state: plaster that comes off, dark windows and a low roof. */
function hall(c) {
  const { ctx, near, low, frame, left, right, back } = c
  const { s1, half, eave, ridge } = HALL
  const s0 = BLOCK.s1
  const bay = (s1 - s0) / 7
  const walls = [[ahead(left, half), s0, s1, 7], [ahead(right, half), -s1, -s0, 7], [ahead(back, s1), -half, half, 3]]
  walls.forEach(([wall, a, b, count], i) => {
    plain(ctx.plaster, wall, a, b, low, eave, RED)
    plain(ctx.plaster, wall, a, b, low, 0.9, CONCRETE, 0.08)
    ctx.plaster.box(wall, i === 2 ? a + (b - a) / count : a, b, 1.9, 2.05, 0, 0.12, RED, { topColour: SNOW })
    ctx.plaster.box(wall, a, b, 8.25, 8.7, 0, 0.1, RIM)
    ctx.paint.box(wall, a - 0.4, b + 0.4, eave - 0.2, eave, 0, 0.6, OLD_ROOF)
    const step = (b - a) / count
    for (let k = 0; k < count; k++) {
      const s = a + (k + 0.5) * step
      const door = i === 2 && k === 0
      arched(c, wall, s, door ? 4 : 2.2, 1.9, door ? 2.4 : 4.2, { light: 0.02, frame: OLD_FRAME, rim: RIM, width: 0.38, rows: 6 })
      if (!door) continue
      inset(ctx, wall, { s, y: 0.4, w: 1.9, h: 3.5 }, { fill: OAK.map((v) => v * 0.6), builder: ctx.wood, rim: RIM, width: 0.38, depth: 0.1, near })
      // Landing of concrete with steps at its side.
      const [l, r] = [s - 1.5, s + 1.5]
      ctx.paint.box(wall, l, r, low - 0.4, 0.4, 0, 2, CONCRETE, { topColour: SNOW })
      for (let n = 1; n < (near ? 7 : 2); n++) ctx.paint.box(wall, r + (n - 1) * 0.32, r + n * 0.32, low - 0.4, 0.4 - n * 0.24, 0, 2, CONCRETE, { topColour: SNOW })
      ctx.colliders.push({ ring: [[l, 0], [r + 2, 0], [r + 2, 2], [l, 2]].map(([u, d]) => {
        const [x, , z] = wall.at(u, 0, d)
        return [x, z]
      }) })
    }
  })
  const [o, y] = [half + 0.6, eave]
  const [p, q] = [frame.at(s0, ridge, 0), frame.at(s1 - 7, ridge, 0)]
  for (const points of [
    [frame.at(s0, y, o), frame.at(s1 + 0.6, y, o), q, p],
    [frame.at(s0, y, -o), frame.at(s1 + 0.6, y, -o), q, p],
    [frame.at(s1 + 0.6, y, o), frame.at(s1 + 0.6, y, -o), q],
  ]) ctx.roof.poly(points, faceNormal(points), OLD_ROOF)
  for (const s of [s0 + bay * 0.6, s1 - bay * 2]) ctx.plaster.box(frame, s - 0.6, s + 0.6, 11, 14.3, 2, 3, CONCRETE, { back: true, topColour: SNOW })
}

/** Neutral light on the new tower and front. The old hall gets only a little of it. */
function floodlights({ ctx, front, left, right, back }) {
  const add = (wall, s, y, d, power, radius = 13) => ctx.field.add(...wall.at(s, y, d), '#ffecd2', power, radius)
  for (const d of [-7.5, 7.5]) add(front, d, 2.8, 4, 12, 12)
  for (const [y, d, power] of [[10, 5, 9], [20, 4.5, 15], [29, 4, 15], [37, 1.5, 12], [45, 1, 9]]) add(front, 0, y, d, power)
  for (const [side, flip] of [[left, 1], [right, -1]]) {
    add(side, flip * 4.6, 3, 14.5, 11, 12)
    for (const [y, d, power] of [[20, 8.6, 14], [29, 8, 14], [38, 6.5, 9]]) add(side, flip * 4.6, y, d, power)
    for (const s of [20, 38]) add(side, flip * s, 3, 14.5, 4, 10)
  }
  add(back, 0, 27, -0.5, 10)
}
