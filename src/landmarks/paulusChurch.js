import { faceNormal } from '../city/building.js'
import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { SNOW, axisFrame, bars, finial, hipRoof, inset, loft, lowest, outline, plain, wallsOf } from './masonry.js'
import { plainSeed } from './parts/building.js'
import { ahead, roundWalls, sidesOf } from './parts/church.js'

/** Pauluse kirik from 1917 by Eliel Saarinen. Photos show the front to Riia street and the parish house. The sides to the garden and the choir are guesses. */
export const ids = [716185]

const BRICK = rgb('#dc9672')
const DEEP = rgb('#b06f54')
const SHADOW = rgb('#3a201a')
const TILE = rgb('#c5593a')
const COPPER = rgb('#7ea294')
const STONE = rgb('#b3aca0')
const RUBBLE = rgb('#7b7270')
const EDGE = rgb('#33383a')
const BARS = rgb('#59493c')
const OAK = rgb('#a9743c')

// Metres from the front to the choir (s) and to the left of the axis (d). Heights come from the laser scan, and
// the parts of the front from a photo that is almost square to it.
const FRONT = 8.3
const MIDDLE = -2.7
const BODY = { s0: -FRONT, s1: 31, d0: -14, d1: 8.3, eave: 9.2, bend: 13.2, ridge: 20.6 }
const ACROSS = { s0: 10.8, s1: 32.7, d0: -21, d1: 15.9, eave: 10.6, ridge: 14.8 }
const TOWER = { s: -4.45, half: 4.1, slope: 0.018, foot: 7.5, shoulder: 28.8, stage: 2.5, eave: 34.4, tip: 44.6 }
const HOUSE = [[-22.3, 22.7], [-13, 22.7], [-13, 24.6], [-1.4, 24.6], [-1.4, 8.2], [-22.3, 8.2]]
const HOUSE_EAVE = 9
const ORIELS = [-7.45, 2.05]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const base = 19.6
  const frame = axisFrame([-391, 937.5], [-0.61, -0.7925], base)
  const c = { ctx, near: !site.far, random: rng(site.id), low: lowest(site) - base, frame, base, ...sidesOf(frame) }
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.6)
  ctx.roof.surface = surfaceValue(ROOF.tile, 0.4)
  body(c)
  crossing(c)
  front(c)
  tower(c)
  choir(c)
  house(c)
  ctx.plaster.surface = 0
  ctx.roof.surface = 0
  floodlights(c)
}

/** Window with bars. `o` is an opening as in masonry.js. */
function glazed({ ctx, near, random }, wall, o, light, [columns, rows] = [2, 3]) {
  inset(ctx, wall, o, { light, rim: DEEP, width: 0.16, depth: 0.09, seed: plainSeed(random, false), near })
  if (!near) return
  bars(ctx, wall, o, BARS, columns, rows, 0.05)
  ctx.paint.box(wall, o.s - o.w / 2 - 0.15, o.s + o.w / 2 + 0.15, o.y - 0.12, o.y, 0, 0.2, STONE, { topColour: SNOW })
}

/** Draws stone parts, which have no courses of brick. */
function stone({ ctx }, surface, draw) {
  const brick = ctx.plaster.surface
  ctx.plaster.surface = surfaceValue(surface, 0.3)
  draw()
  ctx.plaster.surface = brick
}

/** Foot of a wall in field stone. */
const plinth = (c, wall, a, b, top = 0.9) => stone(c, SURFACE.granite, () => plain(c.ctx.plaster, wall, a, b, c.low, top, RUBBLE, 0.06))

const slab = (builder, points, colour) => builder.poly(points, faceNormal(points), colour)

/** The part along a side wall between two places on the axis. */
const spanOn = (c, side) => (a, b) => (side === c.left ? [a, b] : [-b, -a])

function body(c) {
  const { ctx, near, low, frame } = c
  const { s0, s1, d0, d1, eave, bend, ridge } = BODY
  for (const [side, d] of [[c.left, d1], [c.right, -d0]]) {
    const wall = ahead(side, d)
    const span = spanOn(c, side)
    plain(ctx.plaster, wall, ...span(s0, ACROSS.s0), low, eave, BRICK)
    if (side === c.left) continue
    plinth(c, wall, ...span(s0, ACROSS.s0))
    for (let k = 0; k < 5; k++) {
      const s = -(s0 + 2.2 + k * 3.6)
      glazed(c, wall, { s, y: 5.2, w: 1.1, h: 2, kind: 'round' }, 0.5)
      glazed(c, wall, { s, y: 1.5, w: 0.9, h: 2 }, 0.3)
      if (near) ctx.plaster.box(wall, s - 2.1, s - 1.5, low, eave - 0.5, 0, 0.35, BRICK, { topColour: SNOW })
    }
  }
  // Steep tiles above the walls, then a flatter roof up to the ridge.
  const ring = (inwards, y) => [[s0 + inwards, d1 - inwards], [s1, d1 - inwards], [s1, d0 + inwards], [s0 + inwards, d0 + inwards]].map(([s, d]) => frame.at(s, y, d))
  const [a, b] = [ring(-0.25, eave - 0.1), ring(0.8, bend)]
  const [p, q] = [frame.at(1.2, ridge, MIDDLE), frame.at(s1 - 4, ridge, MIDDLE)]
  slab(ctx.roof, [a[0], a[1], b[1], b[0]], TILE)
  slab(ctx.roof, [a[2], a[3], b[3], b[2]], TILE)
  slab(ctx.roof, [a[3], a[0], b[0], b[3]], TILE)
  slab(ctx.roof, [b[0], b[1], q, p], TILE)
  slab(ctx.roof, [b[2], b[3], p, q], TILE)
  slab(ctx.roof, [b[3], b[0], p], TILE)
  slab(ctx.roof, [b[1], b[2], q], TILE)
  slab(ctx.roof, [a[1], a[2], b[2], b[1]], TILE)
  for (const side of [c.left, c.right]) {
    const wall = ahead(side, side === c.left ? d1 : -d0)
    ctx.metal.box(wall, ...spanOn(c, side)(s0 - 0.2, ACROSS.s0), eave - 0.25, eave, 0, 0.3, EDGE)
  }
}

/** The wide part with the galleries. Its roof lies across the axis and is lower than the ridge of the church. */
function crossing(c) {
  const { ctx, near, low, frame, back, front } = c
  const { s0, s1, d0, d1, eave, ridge } = ACROSS
  const m = (s0 + s1) / 2
  for (const [side, d] of [[c.left, d1], [c.right, -d0]]) {
    const wall = ahead(side, d)
    const flip = side === c.left ? 1 : -1
    ctx.plaster.poly([wall.at(flip * s0, low), wall.at(flip * s1, low), wall.at(flip * s1, eave), wall.at(flip * m, ridge), wall.at(flip * s0, eave)], [wall.n[0], 0, wall.n[1]], BRICK)
    plinth(c, wall, ...spanOn(c, side)(s0, s1))
    for (let k = 0; k < 6; k++) {
      const s = flip * (s0 + 2.3 + k * 3.45)
      glazed(c, wall, { s, y: 5.4, w: 1.3, h: 2.6, kind: 'round' }, 0.55)
      glazed(c, wall, { s, y: 1.5, w: 1.1, h: 2 }, 0.35)
      if (near && k) ctx.plaster.box(wall, s - 1.98, s - 1.47, low, 9.4, 0, 0.35, BRICK, { topColour: SNOW })
    }
  }
  for (const [wall, spans] of [[ahead(back, s1), [[-d1, -5.5], [10.2, -d0]]], [ahead(front, -s0), [[BODY.d1, d1], [d0, BODY.d0]]]]) {
    for (const [a, b] of spans) {
      plain(ctx.plaster, wall, a, b, low, eave, BRICK)
      plinth(c, wall, a, b)
      for (const t of [0.3, 0.7]) glazed(c, wall, { s: a + (b - a) * t, y: 5.4, w: 1.1, h: 2, kind: 'round' }, 0.5)
    }
  }
  const at = (s, y, d) => frame.at(s, y, d)
  slab(ctx.roof, [at(s0 - 0.4, eave - 0.1, d0 - 0.3), at(s0 - 0.4, eave - 0.1, d1 + 0.3), at(m, ridge + 0.1, d1 + 0.3), at(m, ridge + 0.1, d0 - 0.3)], TILE)
  slab(ctx.roof, [at(s1 + 0.4, eave - 0.1, d0 - 0.3), at(s1 + 0.4, eave - 0.1, d1 + 0.3), at(m, ridge + 0.1, d1 + 0.3), at(m, ridge + 0.1, d0 - 0.3)], TILE)
}

/** Front to Riia street with a stone arch around the door and two half-round bays. */
function front(c) {
  const { ctx, near, low, frame } = c
  const wall = ahead(c.front, FRONT)
  const { d0, d1, eave } = BODY
  plain(ctx.plaster, wall, d0, d1, low, eave, BRICK)
  plinth(c, wall, d0, d1)
  ctx.metal.box(wall, d0, d1, eave - 0.25, eave, 0, 0.3, EDGE)
  // Between the bays the wall goes up through the roof.
  ctx.plaster.box(wall, -10.6, 5.2, eave - 0.3, 12.3, -1.6, 0.32, BRICK)
  ctx.metal.box(wall, -10.75, 5.35, 12.3, 12.5, -1.6, 0.42, EDGE, { topColour: SNOW })
  for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
    const s = MIDDLE + side * (3.3 + k * 1.45)
    if (s < d0 + 0.6 || s > d1 - 0.4) continue
    glazed(c, wall, { s, y: 1, w: 0.72, h: 1, kind: 'round' }, 0.42, [2, 3])
  }
  for (const d of ORIELS) {
    const outer = (w) => w.n[0] * frame.r[0] + w.n[1] * frame.r[1] < 0.05
    const [bottom, top, r] = [4.6, 13.4, 1.95]
    const sides = roundWalls(frame, -FRONT, d, r, 12).filter(outer)
    sides.forEach((w, i) => {
      plain(ctx.plaster, w, 0, w.length, bottom, top, BRICK)
      stone(c, SURFACE.limestone, () => plain(ctx.plaster, w, -0.03, w.length + 0.03, 3.9, bottom, STONE, 0.1))
      // The stone foot gets narrower towards the wall.
      ctx.paint.poly([w.at(-0.03, 3.9, 0.1), w.at(w.length + 0.03, 3.9, 0.1), w.at(w.length - 0.15, 3.25, -0.6), w.at(0.15, 3.25, -0.6)], [w.n[0] * 0.7, -0.7, w.n[1] * 0.7], STONE)
      slab(ctx.snow, [w.at(-0.08, top + 0.1, 0.2), w.at(w.length + 0.08, top + 0.1, 0.2), frame.at(-FRONT + 0.5, top + 0.7, d)], SNOW)
      ctx.metal.box(w, -0.05, w.length + 0.05, top - 0.12, top + 0.1, 0, 0.2, EDGE)
      if (i && i < sides.length - 1) glazed(c, w, { s: w.length / 2, y: 5.7, w: 0.46, h: 3.5 }, 0.55, [2, 7])
    })
  }
  const door = { s: MIDDLE, y: 0.12, w: 2.5, h: 2.4 }
  // Arch with four steps of stone.
  stone(c, SURFACE.limestone, () => {
    for (let k = 0; k < (near ? 4 : 1); k++) inset(ctx, wall, { s: MIDDLE, y: 0.1, w: 4 - k * 0.36, h: 2.4, kind: 'round' }, { fill: STONE.map((v) => v * (0.9 - k * 0.12)), rim: STONE, width: 0.24, depth: 0.42 - k * 0.09, lift: 0.07 + k * 0.03, near })
    inset(ctx, wall, { ...door, kind: 'round' }, { fill: STONE, lift: 0.18, near })
  })
  inset(ctx, wall, door, { fill: OAK, builder: ctx.wood, lift: 0.2, near })
  if (near) {
    ctx.paint.box(wall, MIDDLE - 0.03, MIDDLE + 0.03, 0.12, 2.5, 0.18, 0.24, SHADOW)
    for (let y = 0.4; y < 2.4; y += 0.36) for (let k = -3; k <= 3; k++) if (k) ctx.wood.box(wall, MIDDLE + k * 0.32 - 0.1, MIDDLE + k * 0.32 + 0.1, y, y + 0.2, 0.18, 0.25, OAK)
    ctx.plaster.box(wall, MIDDLE - 1.7, MIDDLE + 1.7, low, 0.1, 0, 1.2, STONE, { topColour: SNOW })
  }
  const lamp = wall.at(MIDDLE, 3.15, 0.4)
  ctx.bulbs.add(...lamp, rgb('#ffd9a0').map((v) => v * 2), 0.26)
  ctx.field.add(...wall.at(MIDDLE, 3, 1.6), '#ffcf96', 7, 9)

  // Stone balcony with a round bowl, below the long window of the tower.
  const face = ahead(wall, 0.3)
  stone(c, SURFACE.limestone, () => ctx.plaster.box(face, MIDDLE - 1.3, MIDDLE + 1.3, 7.5, 8.9, 0, 0.35, STONE, { topColour: SNOW }))
  const bowl = (r, y) => Array.from({ length: near ? 9 : 5 }, (_, k, all = near ? 8 : 4) => {
    const a = (k / all) * Math.PI
    return face.at(MIDDLE + Math.cos(a) * r, y, 0.3 + Math.sin(a) * r)
  })
  loft(ctx.paint, [bowl(0.1, 6.4), bowl(0.5, 6.6), bowl(0.72, 7.2), bowl(0.72, 9)], STONE)
}

/** The tower gets narrower towards its shoulders. Each side has a long window between two piers. */
function tower(c) {
  const { ctx, near, frame, base } = c
  const { s, half, slope, foot, shoulder, stage, eave, tip } = TOWER
  const sizeAt = (y) => half - slope * y
  const square = (r, y) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => frame.at(s + a * r, y, MIDDLE + b * r))
  const walls = [[c.front, MIDDLE, -s], [c.back, -MIDDLE, s], [c.left, s, MIDDLE], [c.right, -s, -MIDDLE]]
  walls.forEach(([side, m, out], i) => {
    // Along this wall `s` counts from the middle of the tower. `d` counts from the leaning face.
    const leaning = { ...side, at: (u, y, d = 0) => side.at(m + u, y, out + sizeAt(y) + d) }
    const start = [foot, 18.5, 15, 15][i]
    const [open, depth] = [1.15, 0.45]
    for (const e of [-1, 1]) {
      ctx.plaster.poly([leaning.at(e * open, start), leaning.at(e * sizeAt(start), start), leaning.at(e * sizeAt(shoulder), shoulder), leaning.at(e * open, shoulder)], [side.n[0], 0, side.n[1]], BRICK)
      ctx.plaster.poly([leaning.at(e * open, start), leaning.at(e * open, shoulder), leaning.at(e * open, shoulder, -depth), leaning.at(e * open, start, -depth)], [-side.r[0] * e, 0, -side.r[1] * e], DEEP)
      if (near) {
        plain(ctx.plaster, leaning, e * 0.92 - 0.12, e * 0.92 + 0.12, start, shoulder - 0.6, DEEP, -0.2)
      }
    }
    plain(ctx.plaster, leaning, -open, open, start, shoulder + 0.3, BRICK, -depth)
    const sill = Math.max(start + 0.8, 8.9)
    glazed(c, ahead(leaning, -depth), { s: 0, y: sill, w: 1.05, h: 26.2 - sill }, 0.22, [3, Math.round((26.2 - sill) / 0.75)])

    const upper = { ...side, at: (u, y, d = 0) => side.at(m + u, y, out + stage + d) }
    plain(ctx.plaster, upper, -stage, stage, shoulder - 0.5, eave + 0.1, BRICK)
    inset(ctx, upper, { s: 0, y: 31, w: 1, h: 3.2 }, { fill: SHADOW, rim: DEEP, width: 0.12, depth: 0.08, near })
    if (near) for (const u of [-0.25, 0, 0.25]) ctx.paint.box(upper, u - 0.04, u + 0.04, 31, 34.2, 0.03, 0.12, COPPER)
  })
  // The piers end in stone steps that carry snow.
  const centre = { r: frame.r, n: frame.n, at: (a, y, b = 0) => frame.at(s + a, y, MIDDLE + b) }
  const edge = sizeAt(shoulder)
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    for (let k = 0; k < (near ? 4 : 1); k++) {
      const [inner, outer, y] = [0.95 + k * 0.25, edge + 0.08 - k * 0.3, shoulder + k * 0.42]
      const pair = (e) => (e > 0 ? [inner, outer] : [-outer, -inner])
      ctx.plaster.box(centre, ...pair(a), y, y + 0.42, ...pair(b), k % 2 ? DEEP : BRICK, { back: true, topColour: SNOW })
    }
  }
  loft(ctx.paint, [square(stage, eave - 0.25), square(stage + 0.3, eave), square(stage - 0.12, eave + 3.4), square(0.05, tip)], COPPER)
  const [x, , z] = frame.at(s, 0, MIDDLE)
  finial(ctx, x, base + tip - 0.15, z, 0.24, 1.7, Math.atan2(c.front.n[0], c.front.n[1]))
}

/** Low end with a round room for the altar. */
function choir(c) {
  const { ctx, low, frame, back } = c
  const end = ahead(back, 33.6)
  const [a, b, eave, r] = [-5.5, 10.2, 11, 3.75]
  plain(ctx.plaster, end, a, b, low, eave, BRICK)
  for (const [side, d] of [[c.left, -a], [c.right, b]]) plain(ctx.plaster, ahead(side, d), ...spanOn(c, side)(ACROSS.s1, 33.6), low, eave, BRICK)
  for (const d of [-3.8, 8.4]) glazed(c, end, { s: d, y: 5.4, w: 1.1, h: 2, kind: 'round' }, 0.45)
  slab(ctx.roof, [end.at(a, eave, 0.2), end.at(b, eave, 0.2), end.at(b, eave + 2.6, -5), end.at(a, eave + 2.6, -5)], TILE)
  for (const wall of roundWalls(frame, 32.5, MIDDLE + 0.3, r, 12)) {
    if (wall.n[0] * frame.r[0] + wall.n[1] * frame.r[1] < 0.05) continue
    plain(ctx.plaster, wall, 0, wall.length, low, eave - 0.5, BRICK)
    plinth(c, wall, 0, wall.length)
    glazed(c, wall, { s: wall.length / 2, y: 4.6, w: 0.8, h: 3, kind: 'round' }, 0.6)
    slab(ctx.roof, [wall.at(-0.06, eave - 0.5, 0.25), wall.at(wall.length + 0.06, eave - 0.5, 0.25), frame.at(32, eave + 2.4, MIDDLE + 0.3)], TILE)
  }
}

/** Parish house with two floors and round dormers in its steep roof. */
function house(c) {
  const { ctx, near, low, random, frame, base } = c
  const ring = HOUSE.map(([s, d]) => {
    const [x, , z] = frame.at(s, 0, d)
    return [x, z]
  })
  const light = () => (random() < 0.45 ? random.range(0.35, 0.75) : 0.015)
  const [low3, high3] = [[ring, HOUSE_EAVE - 0.05], [offset(ring, -0.95), 13]].map(([r, y]) => r.map(([x, z]) => [x, base + y, z]))
  loft(ctx.roof, [low3, high3], TILE)
  hipRoof(ctx, offset(ring, -0.95), base + 13, 0.33, TILE, { over: 0 })
  wallsOf(ring, base).forEach((wall, i) => {
    plain(ctx.plaster, wall, 0, wall.length, low, HOUSE_EAVE, BRICK)
    plinth(c, wall, 0, wall.length, 0.8)
    ctx.metal.box(wall, -0.2, wall.length + 0.2, HOUSE_EAVE - 0.25, HOUSE_EAVE, 0, 0.28, EDGE)
    if (wall.length < 5) return
    // The wall to the church ends at the front of the church.
    const toChurch = i === 4
    const s0 = toChurch ? 7.2 : 0.4
    const count = Math.round((wall.length - s0) / 4.8)
    const bay = (wall.length - s0 - 0.4) / count
    for (let k = 0; k < count; k++) {
      const m = s0 + (k + 0.5) * bay
      const gate = toChurch && k === 1
      for (const e of gate ? [0] : [-0.95, 0.95]) {
        glazed(c, wall, { s: m + e, y: 5, w: 1, h: 1.9, kind: 'round' }, light(), [2, 4])
        if (!gate) glazed(c, wall, { s: m + e, y: 1.2, w: 1.05, h: 2.4 }, light(), [2, 3])
      }
      if (gate) {
        inset(ctx, wall, { s: m, y: 0.05, w: 3.2, h: 1.6, kind: 'round' }, { fill: OAK.map((v) => v * 0.5), builder: ctx.wood, rim: DEEP, width: 0.45, depth: 0.12, near })
        if (near) bars(ctx, wall, { s: m, y: 0.05, w: 3.2, h: 1.6, kind: 'round' }, SHADOW, 10, 2, 0.05)
      }
      dormer(c, wall, m, light())
      if (near) ctx.metal.box(wall, m - bay / 2 - 0.06, m - bay / 2 + 0.06, low, HOUSE_EAVE, 0, 0.14, EDGE)
    }
  })
  for (const [s, d] of [[-19, 14], [-16, 17], [-6, 13]]) ctx.plaster.box(frame, s - 0.6, s + 0.6, 13.5, 16.6, d - 0.45, d + 0.45, BRICK, { back: true, topColour: SNOW })
}

function dormer({ ctx, near, random }, wall, s, light) {
  const o = { s, y: HOUSE_EAVE + 0.15, w: 1.6, h: 0.75, kind: 'round' }
  const [face, depth] = [ahead(wall, -0.05), -1]
  inset(ctx, face, o, { light, seed: plainSeed(random, false), lift: 0.02, near })
  const [inner, outer] = [outline(o), outline(o, 0.28)]
  for (let i = 1; i < outer.length; i++) {
    const j = (i + 1) % outer.length
    const [a, b, p, q] = [outer[i], outer[j], inner[i], inner[j]]
    ctx.paint.poly([p, q, b, a].map(([u, y]) => face.at(u, y, 0.08)), [wall.n[0], 0, wall.n[1]], EDGE)
    const middle = [(a[0] + b[0]) / 2 - s, (a[1] + b[1]) / 2 - o.y - 0.4]
    ctx.paint.poly([face.at(...a, 0.08), face.at(...b, 0.08), face.at(...b, depth), face.at(...a, depth)], [wall.r[0] * middle[0], middle[1], wall.r[1] * middle[0]], EDGE)
  }
  if (near) bars(ctx, face, o, SNOW, 3, 2, 0.06)
}

/** Orange floodlight on the tower, as in an evening photo from 2008. The lamps along the walls are a guess. */
function floodlights({ ctx, front, left, right, back }) {
  const add = (wall, s, y, d, power, radius = 13) => ctx.field.add(...wall.at(s, y, d), '#ffb070', power, radius)
  for (const [y, power] of [[16, 19], [23, 20], [31, 18], [38, 14]]) add(front, MIDDLE, y, FRONT + 4, power)
  for (const [side, flip] of [[left, 1], [right, -1]]) {
    const out = flip * MIDDLE + TOWER.half
    for (const [y, power] of [[21, 17], [30, 18], [38, 13]]) add(side, flip * TOWER.s, y, out + 4.5, power)
  }
  add(back, -MIDDLE, 30, 4.5, 14)
  for (const d of [-12, -5.8, 0.4, 7]) add(front, d, 2.6, FRONT + 3.4, 15, 12)
  for (const s of [1, 14, 22, 30]) add(right, -s, 3, 24.5 - (s < 10 ? 7 : 0), 14, 13)
  for (const d of [10.5, 15.5, 20.5]) add(front, d, 3, 25.5, 13, 12)
  for (const s of [-19, -12.5]) add(right, -s, 3, -5, 11, 11)
  for (const s of [-16, -6, 14, 24]) add(left, s, 3, s < 0 ? 27.5 : 19, 13, 12)
  add(back, 2.4, 3, 40, 14, 14)
}
