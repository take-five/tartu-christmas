import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { addDoorLamp, openPortal } from './stJohnsDoor.js'
import { AXIS, DOOR, stepsRing } from './stJohnsDoorway.js'
import { SNOW, across, axisFrame, band, bars, brickwork, boxRing, broachSpire, buttress, finial, inset, leanTo, lowest, mirrored, plain, saddleRoof, hipRoof, wallsOf } from './masonry.js'

export const ids = [30232915]

const BRICK = rgb('#bd8268')
const DEEP = rgb('#a3654c')
const TERRACOTTA = rgb('#cf8a66')
const SHADOW = rgb('#4a2c22')
const LIME = rgb('#e2d8cc')
const GLAZED = rgb('#3a6a52')
const METAL = rgb('#55575b')
const STONE = rgb('#77706a')
const YELLOW = rgb('#e8d79c')
const WHITE = rgb('#f1eee6')
const LEAD = rgb('#2a2d31')

// Metres along the church from the west front, and to the north of the tower axis.
// Heights come from the LOD2 model and the levels of the bands from photos.
const TOWER = { size: 12.4, d: AXIS.middle, eave: 34.4, tip: 54.6 }
const NAVE = { s0: 12.2, s1: 41, north: 2.6, south: -7.4, eave: 18.4, ridge: 25.8 }

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const random = rng(site.id)
  const near = !site.far
  const base = site.ground(-165.2, -281)
  ctx.colliders.push({ ring: stepsRing(), y1: base + DOOR.sill })
  const low = lowest(site) - base
  const frame = axisFrame(AXIS.origin, AXIS.way, base)
  const c = { ctx, near, random, base, low, frame, north: frame, south: mirrored(frame), east: across(frame) }
  tower(c)
  nave(c)
  aisles(c)
  choir(c)
  annexes(c)
  yellowHouse(c)
  floodlights(c)
}

const gothic = ({ ctx, near, random }, wall, s, y, w, h, light = random() < 0.75 ? random.range(0.35, 0.7) : 0.05) => {
  const o = { s, y, w, h, kind: 'pointed' }
  inset(ctx, wall, o, { light, rim: DEEP, width: 0.3, depth: 0.2, seed: random(), near })
  if (!near) return
  bars(ctx, wall, o, LEAD, 2, Math.round(h / 0.9), 0.07)
  ctx.paint.box(wall, s - w / 2 - 0.3, s + w / 2 + 0.3, y - 0.25, y - 0.02, 0, 0.32, GLAZED)
}

const niche = ({ ctx, near }, wall, o, fill) => inset(ctx, wall, o, { fill, rim: DEEP, width: 0.16, depth: 0.1, near })

/**
 * A row of terracotta figures, each in its own small niche. The church had about
 * a thousand of them. All are different, but from the street they read as a rhythm.
 */
function figures({ ctx, near }, wall, s0, s1, y, size, d = 0) {
  if (!near) return
  const out = [wall.n[0], 0, wall.n[1]]
  const count = Math.round((s1 - s0) / (size * 0.8))
  for (let k = 0; k < count; k++) {
    const s = s0 + ((k + 0.5) / count) * (s1 - s0)
    const [w, h] = [size * 0.3, size]
    ctx.plaster.poly([wall.at(s - w, y, d + 0.02), wall.at(s + w, y, d + 0.02), wall.at(s + w, y + h * 0.75, d + 0.02), wall.at(s, y + h, d + 0.02), wall.at(s - w, y + h * 0.75, d + 0.02)], out, SHADOW)
    ctx.plaster.box(wall, s - w * 0.55, s + w * 0.55, y, y + h * 0.52, d, d + size * 0.18, TERRACOTTA)
    ctx.plaster.add(new THREE.OctahedronGeometry(size * 0.15), new THREE.Matrix4().setPosition(...wall.at(s, y + h * 0.66, d + size * 0.14)), TERRACOTTA)
  }
}

/** String course of green glazed brick, the mark of this church. */
const course = ({ ctx, base }, ring, y, skip) => band(ctx.paint, ring, base, [[0, y - 0.18], [0.22, y - 0.12], [0.2, y + 0.04], [0, y + 0.22]], GLAZED, skip)

function tower(c) {
  const { ctx, base, low, frame, near } = c
  const { size, d, eave, tip } = TOWER
  const ring = boxRing(frame, 0, size, d - size / 2, d + size / 2)
  const walls = wallsOf(ring, base)
  const [north, east, south, west] = walls
  const middle = size / 2
  walls.forEach((wall) => {
    if (near && wall === west) return
    plain(ctx.plaster, wall, 0, size, low, 0.6, STONE)
    brickwork(ctx, near, wall, 0, size, 0.6, eave, BRICK)
  })
  if (near) {
    // The wall has a hole behind the gable of the open door.
    for (const [a, b] of [[0, middle - DOOR.hole], [middle + DOOR.hole, size]]) {
      plain(ctx.plaster, west, a, b, low, 0.6, STONE)
      brickwork(ctx, near, west, a, b, 0.6, DOOR.top, BRICK)
    }
    brickwork(ctx, near, west, 0, size, DOOR.top, eave, BRICK)
  }
  if (near) {
    // The lower stages are a little wider, which the string courses make visible.
    course(c, ring, 9.1, (i) => i === 1)
    course(c, ring, 16.0, (i) => i === 1)
    course(c, ring, 17.2, (i) => i === 1)
  }
  band(ctx.plaster, ring, base, [[0, eave - 0.7], [0.3, eave - 0.45], [0.55, eave - 0.1], [0.6, eave + 0.1]], rgb('#8f7f70'))
  for (const wall of walls) {
    if (near) for (let k = 0; k < 7; k++) plain(ctx.plaster, wall, 0.6 + k * 1.62, 1.95 + k * 1.62, eave - 1.6, eave - 1.15, LIME, 0.02)
  }

  // Two belfry openings on the sides. The west front has three tall niches instead.
  for (const wall of [north, east, south]) {
    for (const ds of [-0.95, 0.95]) inset(ctx, wall, { s: middle + ds, y: 26.6, w: 1.15, h: 4.1, kind: 'round' }, { light: 0.02, rim: DEEP, width: 0.25, depth: 0.12, near })
    niche(c, wall, { s: middle + 0.5, y: 23.6, w: 0.9, h: 1.1, kind: 'round' }, SHADOW)
  }
  for (const wall of [north, south]) {
    niche(c, wall, { s: middle, y: 17.4, w: 2.0, h: 3.6, kind: 'pointed' }, LIME)
    for (const [a, b] of [[1.2, middle - 1.3], [middle + 1.3, size - 1.2]]) plain(ctx.plaster, wall, a, b, 18.2, 18.65, LIME, 0.02)
    figures(c, wall, 0.9, size - 0.9, 14.9, 0.75)
    figures(c, wall, 0.6, size - 0.6, 8.0, 0.6)
  }
  for (const [wall, s0, count] of [[south, size - 5.8, 4], [north, 1.4, 4]]) arcade(c, wall, s0, count)

  // West front.
  for (const [s, y, h] of [[middle - 3.4, 18.8, 9.6], [middle, 19.6, 11.2], [middle + 3.4, 18.8, 9.6]]) {
    inset(ctx, west, { s, y, w: 1.5, h, kind: 'pointed' }, { fill: DEEP, rim: DEEP, width: 0.24, depth: 0.14, near })
    inset(ctx, west, { s, y: y + h * 0.62, w: 0.95, h: h * 0.3, kind: 'pointed' }, { light: 0.02, lift: 0.06, near })
    inset(ctx, west, { s, y: y + 0.5, w: 0.95, h: 2.0, kind: 'pointed' }, { light: 0.02, lift: 0.06, near })
  }
  plain(ctx.plaster, west, 1.2, size - 1.2, 17.75, 18.2, LIME, 0.02)
  arcade(c, west, middle - 5.0, 8)
  figures(c, west, 0.9, size - 0.9, 14.9, 0.75)
  portal(c, west, middle)

  broachSpire(ctx.metal, frame, middle, d, size / 2 + 0.6, eave + 0.1, { y: eave + 7.6, radius: 4.1 }, tip, METAL)
  const [x, y, z] = frame.at(middle, tip, d)
  finial(ctx, x, y - 0.4, z, 0.42)
  // A gilded weathercock turns on the ball.
  const gold = rgb('#d9a441')
  ctx.metal.box(frame, middle - 0.04, middle + 0.04, tip + 0.3, tip + 2.6, d - 0.04, d + 0.04, gold, { back: true })
  const cock = [[-0.7, 1.9], [-0.15, 1.55], [0.35, 1.7], [0.6, 2.5], [0.25, 2.15], [-0.2, 2.1], [-0.6, 2.75]]
  for (let k = 1; k < cock.length - 1; k++) {
    for (const side of [-1, 1]) ctx.metal.poly([cock[0], cock[k], cock[k + 1]].map(([s, h]) => frame.at(middle + s, tip + h, d + side * 0.02)), [frame.n[0] * side, 0, frame.n[1] * side], gold)
  }
}

/** Blind arcade: white lancets with a white disc between each pair of points. */
function arcade(c, wall, s0, count) {
  for (let k = 0; k < count; k++) niche(c, wall, { s: s0 + 0.62 + k * 1.25, y: 10.9, w: 0.86, h: 2.0, kind: 'round' }, LIME)
  for (let k = 0; k < count - 1; k++) {
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(...wall.at(s0 + 1.25 * (k + 1), 14.05, 0.05))
    c.ctx.plaster.add(new THREE.CircleGeometry(0.42, c.near ? 14 : 6), m, LIME)
  }
  plain(c.ctx.plaster, wall, s0, s0 + count * 1.25, 9.7, 10.25, LIME, 0.02)
}

/** Stepped pointed doorway under a steep gable with rows of larger figures. */
function portal(c, wall, s) {
  const { ctx, near } = c
  const out = [wall.n[0], 0, wall.n[1]]
  const [half, foot, tip, d] = [3.1, 4.4, 11.6, AXIS.gable]
  // Far away the door is a flat picture on the gable. Near the player it is open.
  if (!near) ctx.plaster.poly([wall.at(s - half, c.low, d), wall.at(s + half, c.low, d), wall.at(s + half, foot, d), wall.at(s, tip, d), wall.at(s - half, foot, d)], out, BRICK)
  for (const side of [-1, 1]) {
    ctx.plaster.poly([wall.at(s + side * half, c.low, 0), wall.at(s + side * half, c.low, d), wall.at(s + side * half, foot, d), wall.at(s + side * half, foot, 0)], [wall.r[0] * side, 0, wall.r[1] * side], BRICK)
    const slope = Math.hypot(half, tip - foot)
    const normal = [wall.r[0] * side * (tip - foot) / slope, half / slope, wall.r[1] * side * (tip - foot) / slope]
    const [e, t] = [s + side * (half + 0.15), tip + 0.35]
    ctx.paint.poly([wall.at(e, foot, 0), wall.at(e, foot, d + 0.2), wall.at(s, t, d + 0.2), wall.at(s, t, 0)], normal, GLAZED)
    ctx.paint.poly([wall.at(e, foot, d + 0.2), wall.at(s, t, d + 0.2), wall.at(s, t - 0.75, d + 0.2), wall.at(e - side * 0.32, foot, d + 0.2)], out, GLAZED)
  }
  const front = { ...wall, at: (a, y, b = 0) => wall.at(a, y, b + d) }
  addDoorLamp(c, front, s)
  if (near) openPortal(c, front, s, { half, foot, tip, low: c.low }, { BRICK, DEEP, TERRACOTTA, LIME, STONE })
  else {
    inset(ctx, front, { s, y: 0, w: 4.0, h: 2.6, kind: 'pointed' }, { fill: DEEP, near })
    inset(ctx, front, { s, y: 0.1, w: 2.0, h: 2.7, kind: 'pointed' }, { fill: rgb('#4b2e20'), builder: ctx.wood, lift: 0.15 })
  }
  inset(ctx, front, { s, y: 7.2, w: 0.9, h: 1.3, kind: 'pointed' }, { fill: SHADOW, rim: DEEP, near })
  if (!near) return
  for (const k of [0, 1, 3, 5, 6]) {
    // The figures climb the gable on both sides of the window, with the highest above it.
    const x = (k - 3) * 0.62
    figures(c, front, s + x - 0.4, s + x + 0.4, 9.2 - Math.abs(x) * 2.1 - (k === 3 ? 0 : 0.3), 1.0)
  }
}

function nave(c) {
  const { ctx, near, frame, east, north, south } = c
  const { s0, s1, eave, ridge } = NAVE
  const middle = (NAVE.north + NAVE.south) / 2
  const width = NAVE.north - NAVE.south
  for (const [wall, a, b, d] of [[north, s0, s1, NAVE.north], [south, -s1, -s0, -NAVE.south]]) {
    const face = { ...wall, at: (s, y, out = 0) => wall.at(s, y, out + d) }
    brickwork(ctx, near, face, a, b, 10, eave, BRICK)
    for (let k = 0; k < 6; k++) {
      const s = a + ((k + 0.5) * (b - a)) / 6
      const o = { s, y: 14.6, w: 1.35, h: 1.1, kind: 'round' }
      inset(ctx, face, o, { light: 0.4, rim: DEEP, width: 0.3, depth: 0.2, seed: c.random(), near })
      if (!near) continue
      bars(ctx, face, o, LEAD, 2, 2)
      if (k) ctx.plaster.box(face, s - (b - a) / 12 - 0.3, s - (b - a) / 12 + 0.3, 13, eave - 1.3, 0, 0.22, BRICK)
    }
    figures(c, face, a + 0.3, b - 0.3, eave - 1.05, 0.62)
    ctx.plaster.box(face, a, b, eave - 0.3, eave, 0, 0.3, DEEP)
  }
  saddleRoof(ctx.roof, east, -middle, width + 1, eave - 0.05, ridge - eave, s0, s1 + 0.2, METAL)
  // The east gable stands above the roof of the choir.
  const e = [east.n[0], 0, east.n[1]]
  ctx.plaster.poly([east.at(-NAVE.north, 12, s1), east.at(-NAVE.south, 12, s1), east.at(-NAVE.south, eave, s1), east.at(-middle, ridge - 0.2, s1), east.at(-NAVE.north, eave, s1)], e, BRICK)
  ctx.metal.box(frame, s1 - 1.1, s1 - 0.1, ridge - 0.6, ridge + 0.9, middle - 0.5, middle + 0.5, METAL, { back: true })
  const [x, y, z] = frame.at(s1 - 0.6, ridge + 0.9, middle)
  finial(ctx, x, y, z, 0.2, 1.3)
  if (near) for (const s of [18.5, 32]) for (const side of [-1, 1]) dormer(c, side > 0 ? north : south, side > 0 ? s : -s, side > 0 ? NAVE.north : -NAVE.south)
}

/** Small red triangular dormers sit on the dark roof. */
function dormer({ ctx }, wall, s, d) {
  const [y, rise, half] = [21, 1.5, 0.7]
  const front = d - (y - NAVE.eave) / ((NAVE.ridge - NAVE.eave) / 5.5) + 0.3
  ctx.plaster.poly([wall.at(s - half, y, front), wall.at(s + half, y, front), wall.at(s, y + rise, front)], [wall.n[0], 0, wall.n[1]], TERRACOTTA)
  ctx.plaster.poly([wall.at(s - 0.3, y + 0.15, front + 0.03), wall.at(s + 0.3, y + 0.15, front + 0.03), wall.at(s, y + 0.85, front + 0.03)], [wall.n[0], 0, wall.n[1]], SHADOW)
  saddleRoof(ctx.roof, wall, s, half * 2 + 0.3, y - 0.05, rise + 0.1, front - 2, front + 0.15, METAL)
}

function aisles(c) {
  const { ctx, near, low, north, south } = c
  const rows = [
    { wall: north, flip: 1, d: 7.3, inner: 2.6, s0: 13, s1: 41.5, windows: [10, 16.2, 22.4, 28, 33, 38.4], piers: [6.9, 13.1, 19.4, 25.5, 30.5, 35.6] },
    { wall: south, flip: -1, d: 12.7, inner: 7.4, s0: 12.6, s1: 36.5, windows: [9.4, 15.4], piers: [6.6, 12.6] },
  ]
  for (const { wall, flip, d, inner, s0, s1, windows, piers } of rows) {
    const range = (a, b) => (flip > 0 ? [a, b] : [-b, -a])
    leanTo(ctx, near, wall, ...range(5.9, s0), [inner + 1.2, 15.6], [d, 11.5], low, BRICK, METAL)
    leanTo(ctx, near, wall, ...range(s0, s1), [inner, 13.4], [d, 11.5], low, BRICK, METAL)
    const face = { ...wall, at: (s, y, out = 0) => wall.at(s, y, out + d) }
    const [a, b] = range(5.9, s1)
    plain(ctx.plaster, face, a, b, low, 0.8, STONE, 0.05)
    for (const s of windows) gothic(c, face, s * flip, 3.4, 1.7, 4.9)
    for (const s of piers) buttress(ctx, face, s * flip, 1.4, low, near ? [[3.2, 1.0], [8.8, 0.8]] : [[8.8, 0.9]], BRICK, GLAZED)
    if (near) {
      const free = flip > 0 ? [a, b] : range(5.9, 19.5)
      figures(c, face, free[0] + 0.2, free[1] - 0.2, 10.1, 0.6)
    }
  }
}

function choir(c) {
  const { ctx, near, base, low, frame } = c
  const ring = [[41, 3.6], [54.6, 3.5], [56.9, -0.4], [56.9, -4.9], [54.6, -8.5], [41, -8.5]].map(([s, d]) => {
    const [x, , z] = frame.at(s, 0, d)
    return [x, z]
  })
  const eave = 14.1
  const walls = wallsOf(ring, base)
  walls.slice(0, 5).forEach((wall, i) => {
    plain(ctx.plaster, wall, 0, wall.length, low, 1.6, STONE, 0.12)
    brickwork(ctx, near, wall, 0, wall.length, 1.6, eave, BRICK)
    const axes = i === 0 ? [11.6] : i === 4 ? [1.9, 6.2, 10.4] : [wall.length / 2]
    for (const s of axes) gothic(c, wall, s, 4.6, 1.7, 6.0, 0.55)
    if (i === 4) for (const s of [4.05, 8.3]) buttress(ctx, wall, s, 1.1, low, [[4.0, 1.05], [11.2, 0.7]], BRICK, GLAZED)
    // One buttress on each corner of the apse.
    if (i < 4) buttress(ctx, wall, wall.length - 0.1, 1.2, low, [[4.0, 0.95], [11.2, 0.65]], BRICK, GLAZED)
    figures(c, wall, 0.2, wall.length - 0.2, eave - 1.1, 0.6)
  })
  if (near) course(c, ring, 4.2, (i) => i === 5)
  band(ctx.plaster, ring, base, [[0, eave - 0.35], [0.3, eave - 0.1], [0.35, eave + 0.1]], DEEP, (i) => i === 5)
  hipRoof(ctx, ring, base + eave + 0.1, 1.24, METAL, { over: 0.45 })
  const [x, y, z] = frame.at(50.4, 22.4, -2.4)
  finial(ctx, x, y, z, 0.22, 1.3)
}

function annexes(c) {
  const { ctx, near, low, north, south, east } = c
  // Sacristy on the north side of the choir.
  leanTo(ctx, near, north, 41.6, 51.9, [3.5, 7.5], [7.1, 5.4], low, BRICK, METAL)
  // South chapel with a gable towards the street.
  const [s0, s1, d] = [29.5, 36.3, 19.6]
  const face = { ...south, at: (s, y, out = 0) => south.at(s, y, out + d) }
  brickwork(ctx, near, face, -s1, -s0, low, 12.2, BRICK)
  ctx.plaster.poly([face.at(-s1, 12.2), face.at(-s0, 12.2), face.at(-(s0 + s1) / 2, 15.6)], [south.n[0], 0, south.n[1]], BRICK)
  gothic(c, face, -(s0 + s1) / 2, 4.2, 2.0, 5.4)
  for (const s of [s0 + 0.5, s1 - 0.5]) buttress(ctx, face, -s, 1.1, low, [[4, 0.95], [9, 0.6]], BRICK, GLAZED)
  for (const [s, sign] of [[s0, -1], [s1, 1]]) {
    const side = [east.n[0] * sign, 0, east.n[1] * sign]
    ctx.plaster.poly([south.at(-s, low, 7), south.at(-s, low, d), south.at(-s, 12.2, d), south.at(-s, 12.2, 7)], side, BRICK)
  }
  saddleRoof(ctx.roof, south, -(s0 + s1) / 2, s1 - s0 + 0.7, 12.05, 3.6, 8, d + 0.25, METAL)
  // Low rooms on both sides of the chapel. The eastern roof falls towards the choir.
  leanTo(ctx, near, south, -s0, -19.4, [12.7, 10], [19.0, 6.5], low, BRICK, METAL)
  niche(c, { ...south, at: (s, y, out = 0) => south.at(s, y, out + 19.0) }, { s: -22, y: 0.2, w: 1.8, h: 1.5, kind: 'round' }, rgb('#3c4046'))
  leanTo(ctx, near, east, 12.6, 20.5, [s1, 8.4], [42.6, 3.9], low, BRICK, METAL)
  ctx.plaster.box(south, -42.8, -s1, low, 14.4, 8, 12.4, BRICK)
  ctx.snow.box(south, -42.85, -s1, 14.4, 14.55, 8, 12.5, SNOW)
  const wall = { ...east, at: (s, y, out = 0) => east.at(s, y, out + 42.8) }
  gothic(c, wall, 10.4, 5.4, 1.7, 4.2, 0.1)
  if (!near) return
  const low2 = { ...east, at: (s, y, out = 0) => east.at(s, y, out + 42.6) }
  for (const s of [14.5, 18.5]) inset(ctx, low2, { s, y: 1.2, w: 1.2, h: 1.6 }, { fill: SHADOW, rim: DEEP })
}

/** The small plastered house against the south side of the tower. */
function yellowHouse(c) {
  const { ctx, near, base, low, frame } = c
  const ring = boxRing(frame, 0.4, 7, -13.72, -8.6)
  wallsOf(ring, base).forEach((wall, i) => {
    if (!i) return
    plain(ctx.plaster, wall, 0, wall.length, low, 4.6, YELLOW)
    const o = { s: wall.length / 2, y: 1.6, w: 1.0, h: 1.6 }
    inset(ctx, wall, o, { light: i === 2 ? 0.8 : 0.02, rim: WHITE, width: 0.2, depth: 0.1, near })
    if (!near) return
    bars(ctx, wall, o, WHITE, 2, 2)
    for (const s of [0.3, wall.length - 0.3]) ctx.plaster.box(wall, s - 0.28, s + 0.27, 0, 4.2, 0, 0.1, WHITE)
  })
  band(ctx.plaster, ring, base, [[0, 4.1], [0.12, 4.2], [0.35, 4.6], [0.35, 4.75]], WHITE)
  hipRoof(ctx, ring, base + 4.75, 0.3, METAL, { over: 0.4 })
}

/** Warm floodlights at the foot of the tower and small lamps along the walls. */
function floodlights({ ctx, north, south, frame }) {
  const add = (wall, s, y, d, colour, power, radius) => ctx.field.add(...wall.at(s, y, d), colour, power, radius)
  for (const y of [3, 11, 20, 28]) {
    add(frame, -3.2, y, TOWER.d, '#ffbe82', 17 - y * 0.2, 12)
    add(south, -4, y + 1.5, 12.2, '#ffbe82', 13 - y * 0.2, 11)
    add(north, 4, y + 1.5, 7.2, '#ffbe82', 11 - y * 0.2, 10)
  }
  for (const s of [10, 19, 28, 37, 46]) add(north, s, 3.5, 9.6, '#ffbe82', 9, 11)
  add(south, -16, 3.5, 15.5, '#ffbe82', 8, 11)
  for (const s of [27, 39]) add(south, -s, 3.5, 22.5, '#ffbe82', 8, 11)
  for (const d of [-9, 1]) add(frame, 59.5, 4, d, '#ffbe82', 9, 12)
}
