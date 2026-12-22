import { faceNormal } from '../city/building.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { across, axisFrame, bars, brickwork, buttress, finial, hipRoof, inset, loft, lowest, mirrored, plain, saddleRoof, wallsOf } from './masonry.js'

export const ids = [30236549]

const BRICK = rgb('#c47a58')
const DEEP = rgb('#a55d42')
const PALE = rgb('#d69373')
const SILVER = rgb('#c3c9cf')
const SLATE = rgb('#4d5b57')
const YELLOW = rgb('#d6b45a')
const CREAM = rgb('#ded5b0')
const ROOF = rgb('#6b5148')
const DARK = rgb('#22181a')

// `s` runs from the apse in the north to the tower in the south, `d` to the east.
// Heights of the roofs are from the LOD2 model, the spire is from the surface model.
const AXIS = -1.5
const TOWER = { s0: 24.1, s1: 31.0, top: 27.0, collar: 41.8, tip: 46.2 }
const NAVE = { s0: 5, s1: 25.5, half: 6.2, eave: 12.0, ridge: 20.6 }

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const random = rng(site.id)
  const near = !site.far
  const base = site.ground(-733, -264.2)
  const frame = axisFrame([-724.4, -294.7], [-0.286, 0.958], base)
  const c = { ctx, near, random, base, low: lowest(site) - base, frame, east: frame, west: mirrored(frame), south: across(frame) }
  nave(c)
  apse(c)
  transepts(c)
  tower(c)
  for (const [s, y, d, power] of [[35, 4, AXIS, 12], [35.5, 14, AXIS, 13], [34.5, 23, AXIS, 11], [29, 6, 7.5, 9], [29, 6, -10.5, 9], [28, 22, 5, 9], [28, 22, -8, 9], [18, 4, 8.5, 8], [18, 4, -11.5, 8], [-3.5, 4, AXIS, 9]]) {
    ctx.field.add(...frame.at(s, y, d), '#ffbd84', power, 12)
  }
}

function lancet(c, wall, s, y, w, h, light = c.random() < 0.7 ? c.random.range(0.35, 0.7) : 0.04) {
  const o = { s, y, w, h, kind: 'pointed' }
  inset(c.ctx, wall, o, { light, rim: DEEP, width: 0.26, depth: 0.18, seed: c.random(), near: c.near })
  if (c.near) bars(c.ctx, wall, o, YELLOW, 3, Math.round(h / 0.7), 0.05)
}

const faceAt = (wall, d) => ({ ...wall, at: (s, y, out = 0) => wall.at(s, y, out + d) })

/** Bricks laid on edge make a toothed band under the eaves. */
function teeth({ ctx, near }, wall, s0, s1, y) {
  if (!near) return
  const count = Math.round((s1 - s0) / 0.5)
  for (let k = 0; k < count; k++) {
    const s = s0 + ((k + 0.5) / count) * (s1 - s0)
    ctx.plaster.box(wall, s - 0.12, s + 0.12, y - 0.4, y, 0, 0.16, PALE)
  }
  ctx.plaster.box(wall, s0, s1, y, y + 0.22, 0, 0.22, DEEP)
}

function nave(c) {
  const { ctx, near, low, east, west, south } = c
  const { s0, s1, half, eave, ridge } = NAVE
  for (const [wall, flip, d] of [[east, 1, AXIS + half], [west, -1, half - AXIS]]) {
    const face = faceAt(wall, d)
    const [a, b] = flip > 0 ? [s0, s1] : [-s1, -s0]
    brickwork(ctx, near, face, a, b, low, eave, BRICK)
    for (const s of [14.2, 18.9, 23.4]) lancet(c, face, s * flip, 4.2, 1.5, 4.2)
    for (const s of [12, 16.4, 21.4]) buttress(ctx, face, s * flip, 1.2, low, near ? [[4.5, 0.95], [9.6, 0.65]] : [[9.6, 0.8]], BRICK, SILVER)
    teeth(c, face, a, b, eave - 0.45)
  }
  saddleRoof(ctx.roof, south, -AXIS, half * 2 + 1, eave - 0.1, ridge - eave, 6.4, s1 + 0.2, ROOF)
  // The gable wall shows on both sides of the tower.
  const [m, out] = [-AXIS, [south.n[0], 0, south.n[1]]]
  const gable = (d, normal) => ctx.plaster.poly([[m - half, low], [m + half, low], [m + half, eave], [m, ridge - 0.2], [m - half, eave]].map(([s, y]) => south.at(s, y, d)), normal, BRICK)
  gable(s1, out)
  // The roof of the apse is lower than the ridge, and the other gable shows above it.
  gable(6.5, out.map((v) => -v))
}

function apse(c) {
  const { ctx, near, base, low, frame } = c
  const ring = [[6.5, 4.7], [6.5, -7.7], [2.4, -6.9], [0, -3.9], [0, 0.9], [2.4, 3.9]].map(([s, d]) => {
    const [x, , z] = frame.at(s, 0, d)
    return [x, z]
  })
  const { eave } = NAVE
  wallsOf(ring, base).forEach((wall, i) => {
    if (!i) return
    brickwork(ctx, near, wall, 0, wall.length, low, eave, BRICK)
    lancet(c, wall, wall.length / 2, 4.4, 1.3, 4.6)
    if (i > 1) buttress(ctx, wall, 0.1, 1.1, low, near ? [[4.5, 0.95], [9.6, 0.65]] : [[9.6, 0.8]], BRICK, SILVER)
    teeth(c, wall, 0, wall.length, eave - 0.45)
  })
  hipRoof(ctx, ring, base + eave - 0.1, 1.36, ROOF, { over: 0.5, cap: NAVE.ridge - eave })
}

/** Low side rooms with their own gables, one on each side. */
function transepts(c) {
  const { ctx, near, low, east, west } = c
  for (const [wall, flip, d, inner] of [[east, 1, 9.2, 4], [west, -1, 11.9, 6]]) {
    const face = faceAt(wall, d)
    const [s0, s1] = [5.6, 11.4]
    const [a, b] = flip > 0 ? [s0, s1] : [-s1, -s0]
    brickwork(ctx, near, face, a, b, low, 4.6, BRICK)
    ctx.plaster.poly([face.at(a, 4.6), face.at(b, 4.6), face.at((a + b) / 2, 8.6)], [wall.n[0], 0, wall.n[1]], BRICK)
    for (const [s, sign] of [[a, -1], [b, 1]]) ctx.plaster.poly([wall.at(s, low, inner), wall.at(s, low, d), wall.at(s, 4.6, d), wall.at(s, 4.6, inner)], [wall.r[0] * sign, 0, wall.r[1] * sign], BRICK)
    lancet(c, face, (a + b) / 2, 1.7, 1.2, 2.6)
    for (const s of [a + 0.4, b - 0.4]) buttress(ctx, face, s, 0.9, low, [[3.6, 0.7]], BRICK, SILVER)
    saddleRoof(ctx.roof, wall, (a + b) / 2, b - a + 0.6, 4.45, 4.3, inner - 1, d + 0.25, ROOF)
  }
}

function tower(c) {
  const { ctx, near, low, frame, base } = c
  const { s0, s1, top, collar, tip } = TOWER
  const half = (s1 - s0) / 2
  const centre = (s0 + s1) / 2
  const ring = [[s0, AXIS + half], [s1, AXIS + half], [s1, AXIS - half], [s0, AXIS - half]].map(([s, d]) => {
    const [x, , z] = frame.at(s, 0, d)
    return [x, z]
  })
  const walls = wallsOf(ring, base)
  walls.forEach((wall, i) => {
    const front = i === 1
    const m = half
    brickwork(ctx, near, wall, 0, wall.length, low, top, BRICK)
    // Buttresses climb the corners in three steps, each with a zinc cap.
    if (i !== 3) for (const s of [0.55, wall.length - 0.55]) buttress(ctx, wall, s, 1.05, low, near ? [[13.6, 1.0], [19.2, 0.75], [24.4, 0.45]] : [[19.2, 0.9]], BRICK, SILVER)
    for (const ds of [-1.05, 1.05]) inset(ctx, wall, { s: m + ds, y: 19.6, w: 0.85, h: 4.7, kind: 'pointed' }, { light: 0.03, rim: DEEP, width: 0.24, depth: 0.14, near })
    ctx.plaster.box(wall, 0, wall.length, top - 0.3, top, 0, 0.22, DEEP)
    teeth(c, wall, 0, wall.length, top - 1.0)
    if (near) {
      ctx.paint.box(wall, 1.1, wall.length - 1.1, 18.8, 18.95, 0, 0.3, SILVER)
      ctx.paint.box(wall, 1.1, wall.length - 1.1, 13.9, 14.05, 0, 0.3, SILVER)
      teeth(c, wall, 1.1, wall.length - 1.1, 13.1)
    }
    if (i === 3) return
    const rose = { s: m, y: 16.2, w: 1.5, h: 0.01, kind: 'round' }
    inset(ctx, wall, rose, { light: 0.4, seed: 0.4 })
    inset(ctx, { ...wall, at: (s, y, d = 0) => wall.at(s, 32.4 - y, d) }, rose, { light: 0.4, seed: 0.4 })
    if (near) for (let k = 0; k < 16; k++) {
      const p = (r, j) => wall.at(m + Math.cos((j / 16) * Math.PI * 2) * r, 16.2 + Math.sin((j / 16) * Math.PI * 2) * r, 0.16)
      ctx.plaster.poly([p(0.75, k), p(0.75, k + 1), p(1.02, k + 1), p(1.02, k)], [wall.n[0], 0, wall.n[1]], DEEP)
      ctx.paint.poly([p(0.68, k), p(0.68, k + 1), p(0.76, k + 1), p(0.76, k)], [wall.n[0], 0, wall.n[1]], YELLOW)
    }
    for (const ds of [-1.0, 1.0]) lancet(c, wall, m + ds, 8.4, 1.15, 2.7, 0.55)
    if (front) portal(c, wall, m)
  })

  // Main spire between four corner spikes.
  const ringAt = (s, d, r, sides, y) => Array.from({ length: sides }, (_, k) => {
    const a = ((k + 0.5) / sides) * Math.PI * 2
    return frame.at(s + Math.cos(a) * r, y, d + Math.sin(a) * r)
  })
  loft(ctx.paint, [ringAt(centre, AXIS, 3.45, 8, top), ringAt(centre, AXIS, 0.95, 8, collar)], SILVER)
  loft(ctx.paint, [ringAt(centre, AXIS, 0.95, 8, collar - 0.2), ringAt(centre, AXIS, 1.12, 8, collar), ringAt(centre, AXIS, 1.12, 8, collar + 0.25), ringAt(centre, AXIS, 0.8, 8, collar + 0.3), ringAt(centre, AXIS, 0.06, 8, tip)], SLATE)
  for (const ds of [-1, 1]) for (const dd of [-1, 1]) {
    const [s, d] = [centre + ds * (half - 0.95), AXIS + dd * (half - 0.95)]
    loft(ctx.paint, [ringAt(s, d, 1.42, 4, top), ringAt(s, d, 0.04, 4, 35.2)], SILVER)
  }
  // The deck between the spikes catches snow.
  const deck = ringAt(centre, AXIS, half * Math.SQRT2 + 0.2, 4, top + 0.05)
  ctx.snow.poly(deck, faceNormal(deck), rgb('#c9d2e0'))
  for (const wall of walls) lucarne(c, wall, half)
  finial(ctx, ...frame.at(centre, tip - 0.1, AXIS), 0.16, 1.7, Math.atan2(frame.n[0], frame.n[1]) - Math.PI / 2)
}

function lucarne({ ctx, near }, wall, m) {
  ctx.plaster.box(wall, m - 0.75, m + 0.75, 27, 29.4, -1.8, -0.35, BRICK)
  inset(ctx, { ...wall, at: (s, y, d = 0) => wall.at(s, y, d - 0.35) }, { s: m, y: 27.4, w: 0.85, h: 1.7 }, { fill: DARK, near: false })
  const base = [[-0.95, -0.15], [0.95, -0.15], [0.95, -2], [-0.95, -2]].map(([s, d]) => wall.at(m + s, 29.4, d))
  const tip = wall.at(m, 32.8, -1.35)
  loft(ctx.paint, [base, base.map(() => tip)], BRICK)
  if (near) ctx.plaster.box(wall, m - 0.95, m + 0.95, 29.25, 29.45, -1.9, -0.15, DEEP)
}

/** Pale carved double door in a pointed arch, with a steep brick gable above. */
function portal({ ctx, near }, wall, s) {
  const out = [wall.n[0], 0, wall.n[1]]
  const [half, foot, tip, d] = [2.2, 4.6, 7.7, 0.7]
  ctx.plaster.poly([wall.at(s - half, -0.5, d), wall.at(s + half, -0.5, d), wall.at(s + half, foot, d), wall.at(s, tip, d), wall.at(s - half, foot, d)], out, BRICK)
  for (const side of [-1, 1]) {
    ctx.plaster.poly([wall.at(s + side * half, -0.5, 0), wall.at(s + side * half, -0.5, d), wall.at(s + side * half, foot, d), wall.at(s + side * half, foot, 0)], [wall.r[0] * side, 0, wall.r[1] * side], BRICK)
    const roof = [wall.at(s + side * (half + 0.25), foot - 0.1, 0), wall.at(s + side * (half + 0.25), foot - 0.1, d + 0.2), wall.at(s, tip + 0.3, d + 0.2), wall.at(s, tip + 0.3, 0)]
    ctx.paint.poly(roof, faceNormal(roof), SLATE)
    ctx.plaster.poly([wall.at(s + side * (half + 0.25), foot - 0.1, d + 0.2), wall.at(s, tip + 0.3, d + 0.2), wall.at(s, tip - 0.1, d + 0.2), wall.at(s + side * (half - 0.05), foot - 0.1, d + 0.2)], out, DEEP)
  }
  const front = { ...wall, at: (a, y, b = 0) => wall.at(a, y, b + d) }
  const o = { s, y: 0.3, w: 2.5, h: 2.7, kind: 'pointed' }
  inset(ctx, front, o, { fill: CREAM, builder: ctx.paint, rim: DEEP, width: 0.4, depth: 0.2, near })
  finial(ctx, ...front.at(s, tip + 0.2, 0.05), 0.07, 0.9, Math.atan2(wall.n[0], wall.n[1]))
  if (!near) return
  plain(ctx.paint, front, s - 0.03, s + 0.03, 0.3, 5.1, SLATE, 0.05)
  plain(ctx.paint, front, s - 1.25, s + 1.25, 2.85, 2.95, SLATE, 0.05)
  for (const ds of [-0.62, 0.62]) for (const [y0, y1] of [[0.5, 1.4], [1.6, 2.7]]) ctx.paint.box(front, s + ds - 0.42, s + ds + 0.42, y0, y1, 0.03, 0.07, rgb('#cbbf95'))
}
