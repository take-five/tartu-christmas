import * as THREE from 'three'
import { SNOW, faceNormal } from '../city/building.js'
import { gable, windowFrame } from '../city/facade.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { lettering } from './parts/lettering.js'
import { band, cell, lowest, outline, plain, wallsOf } from './masonry.js'

export const ids = [30236108]

const PINK = rgb('#ecd8cd')
const STONE = rgb('#d6cbc0')
const JOINT = rgb('#a79c92')
const WHITE = rgb('#f1eeea')
const SHADE = rgb('#cfcac5')
const PLINTH = rgb('#85878a')
const SHUTTER = rgb('#c6c5c4')
const SLATE = rgb('#5f6b73')
const IRON = rgb('#26282b')
const GREY_ROOF = rgb('#6d7a82')
const POSTER = [0.95, 0.8, 0.58]
const GRANITE = rgb('#b5aca0')
const BRASS = rgb('#b8913a')

const RING = new THREE.TorusGeometry(0.06, 0.009, 3, 8)

// Heights above the square and distances along the walls, measured on a photo
// whose camera was fitted to the footprint. The same fit gives the lean:
// 0.046 m for each metre of height, with an error of about 0.01.
const LEAN = 0.046
const LEVEL = { plinth: 0.75, string: 4.2, floor: 4.65, relief: 8.45, capital: 11.6, architrave: 11.95, frieze: 12.35, cornice: 13.05, eaves: 13.5, ridge: 17.4 }
const WINDOWS = [{ y: 5.2, h: 2.45 }, { y: 9.75, h: 1.7 }]
// Long walls, from the square to the back. The second bay has painted shutters.
const BAYS = { edges: [0, 3, 6.5, 10.1, 13.6, 17.2, 20.8, 25.3, 29.8], windows: [1.25, 4.75, 8.3, 12, 15.45, 18.9, 23, 27.5, 32.2], closed: 1, middle: [3, 6] }

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const near = !site.far
  const walls = frames(site)
  const c = { ctx, near, random: rng(site.id), base: walls.base, low: lowest(site) - walls.base }
  const starts = Object.values(ctx.builders).map((b) => [b, b.position.length])

  front(c, walls.front)
  side(c, walls.west, (s) => s)
  side(c, walls.east, (s) => walls.east.length - s)
  back(c, walls.back)
  mouldings(c, walls)
  roof(c, walls)

  for (const [builder, from] of starts) tilt(builder, from, walls.front.r, walls.base)
}

/** Walls by their direction. The front is the short wall that looks onto the square. */
function frames(site) {
  const facing = (w) => w.n[0] * 0.355 + w.n[1] * 0.935
  const flat = wallsOf(site.ring, 0)
  const i = flat.reduce((best, w, k) => (facing(w) > facing(flat[best]) ? k : best), 0)
  const at = (s) => site.ground(...[0, 2].map((k) => flat[i].at(s, 0, 0.6)[k]))
  const base = (at(0) + at(flat[i].length / 2) + at(flat[i].length)) / 3
  const walls = wallsOf(site.ring, base)
  const [front, west, back, east] = [0, 1, 2, 3].map((k) => walls[(i + k) % 4])
  return { front, west, back, east, base, ring: site.ring, order: [0, 1, 2, 3].map((k) => (i + k) % 4) }
}

/** Leans everything towards the west. The foot stays in its place. */
function tilt({ position }, from, [rx, rz], base) {
  for (let i = from; i < position.length; i += 3) {
    const shift = Math.max(0, position[i + 1] - base) * LEAN
    position[i] += rx * shift
    position[i + 2] += rz * shift
  }
}

function pane(c, wall, area, o, closed, colour, light) {
  const { ctx, near, random } = c
  cell(closed ? { ...ctx, wood: ctx.paint } : ctx, near, wall, area, closed ? { ...o, solid: SHUTTER } : o, colour, light, random)
  if (!near) return
  windowFrame(ctx, wall, o, WHITE, { transom: o.h > 2 ? 0.7 : 0.66 })
  if (closed) ctx.paint.box(wall, o.s - o.w / 2, o.s + o.w / 2, o.y + o.h * 0.33, o.y + o.h * 0.33 + 0.04, -0.2, -0.15, WHITE)
  ctx.paint.box(wall, o.s - o.w / 2 - 0.08, o.s + o.w / 2 + 0.08, o.y - 0.06, o.y, 0, 0.1, SLATE)
  ctx.snow.box(wall, o.s - o.w / 2 - 0.06, o.s + o.w / 2 + 0.06, o.y, o.y + 0.03, -0.02, 0.09, SNOW)
}

const lit = (random, chance = 0.45) => (random() < chance ? random.range(0.35, 0.9) : 0.015)

/** Flat pilaster with flutes, a foot and a capital. */
function pilaster({ ctx, near }, wall, s0, s1, depth, flutes) {
  const { floor, capital, architrave } = LEVEL
  ctx.plaster.box(wall, s0, s1, floor, capital, 0, depth, WHITE)
  if (!near) return
  ctx.plaster.box(wall, s0 - 0.04, s1 + 0.04, floor, floor + 0.7, 0, depth + 0.04, WHITE)
  const step = (s1 - s0) / (flutes + 0.5)
  for (let k = 0; k < flutes; k++) {
    const s = s0 + (k + 0.75) * step
    plain(ctx.plaster, wall, s - step * 0.22, s + step * 0.22, floor + 0.85, capital - 0.15, SHADE, depth + 0.006)
  }
  for (const [y0, y1, d] of [[capital - 0.1, capital, 0.04], [capital, capital + 0.14, 0.1], [capital + 0.14, architrave, 0.18]]) ctx.plaster.box(wall, s0 - d * 0.7, s1 + d * 0.7, y0, y1, 0, depth + d, WHITE)
}

/** Joints between the stone courses of the ground floor. They stop at the openings. */
function courses({ ctx, near }, wall, openings) {
  if (!near) return
  const { plinth, string } = LEVEL
  for (let y = plinth + 0.5; y < string - 0.2; y += 0.49) {
    let from = 0
    for (const o of [...openings].sort((a, b) => a.s - b.s)) {
      if (y < o.y - 0.1 || y > o.y + o.h + 0.1) continue
      if (o.s - o.w / 2 - 0.1 > from) plain(ctx.plaster, wall, from, o.s - o.w / 2 - 0.1, y, y + 0.05, JOINT, 0.008)
      from = o.s + o.w / 2 + 0.1
    }
    if (from < wall.length) plain(ctx.plaster, wall, from, wall.length, y, y + 0.05, JOINT, 0.008)
  }
  // Fan of three stones above each opening.
  for (const { s, y, h } of openings) for (const k of [-1, 0, 1]) {
    const [y0, y1] = [y + h + 0.14, string - 0.06]
    if (y1 - y0 < 0.25) continue
    const edge = (at, t) => s + (k + at) * (0.26 + 0.12 * t)
    ctx.plaster.poly([wall.at(edge(-0.42, 0), y0, 0.05), wall.at(edge(0.42, 0), y0, 0.05), wall.at(edge(0.42, 1), y1, 0.05), wall.at(edge(-0.42, 1), y1, 0.05)], [wall.n[0], 0, wall.n[1]], WHITE.map((v) => v * 0.88))
  }
}

function footing({ ctx, low }, wall, except) {
  const spans = except ? [[0, except[0]], [except[1], wall.length]] : [[0, wall.length]]
  for (const [a, b] of spans) ctx.plaster.box(wall, a, b, low, LEVEL.plinth, 0, 0.05, PLINTH)
  plain(ctx.plaster, wall, 0, wall.length, low, LEVEL.plinth, PLINTH)
}

function front(c, wall) {
  const { ctx, near, random } = c
  const { plinth, string, frieze } = LEVEL
  const middle = wall.length / 2
  const door = { s: middle, w: 1.5, y: 0.45, h: 3 }
  const posters = [-1.95, 1.95].map((ds) => ({ s: middle + ds, w: 1.25, y: 1.5, h: 1.95 }))

  footing(c, wall, [door.s - door.w / 2 - 0.12, door.s + door.w / 2 + 0.12])
  cell(ctx, near, wall, { s0: middle - 1.2, s1: middle + 1.2, y0: 0.3, y1: string }, door, STONE, 0.75, random)
  for (const [a, b] of [[0, middle - 1.2], [middle + 1.2, wall.length]]) plain(ctx.plaster, wall, a, b, plinth, string, STONE)
  courses(c, wall, [door, ...posters])
  entrance(c, wall, door)
  posters.forEach((o, i) => poster(c, wall, o, i ? flowerPoster : letterPoster))
  if (near) plates(ctx, wall, middle)

  const bays = [[0, 2.65], [2.65, wall.length - 2.65], [wall.length - 2.65, wall.length]]
  const centres = [middle - 1.93, middle, middle + 1.93]
  WINDOWS.forEach(({ y, h }, level) => bays.forEach(([s0, s1], k) => {
    const area = { s0, s1, y0: level ? LEVEL.relief : string, y1: level ? frieze : LEVEL.relief }
    // The balcony door reaches down to the balcony floor.
    const o = k === 1 && !level ? { s: centres[k], w: 1.2, y: 4.72, h: 2.93 } : { s: centres[k], w: 1.2, y, h }
    pane(c, wall, area, o, k !== 1, PINK, k === 1 ? 0.7 : 0)
  }))
  for (const s of [0, wall.length - 1]) pilaster(c, wall, s, s + 1, 0.16, 6)
  for (const s of [2.65, wall.length - 2.65]) pilaster(c, wall, s - 0.19, s + 0.19, 0.09, 3)
  balcony(c, wall, middle)

  for (const { s } of posters) ctx.field.add(...wall.at(s, 2.6, 0.9), '#ffe2b8', 5, 7)
  ctx.field.add(...wall.at(middle, 3.3, 1.3), '#ffcf94', 2.5, 8)
  // Street light on the upper floors, so that the lean shows against the sky.
  for (const s of [1.2, wall.length - 1.2]) ctx.field.add(...wall.at(s, 8, 2.2), '#ffe4c4', 7, 12)
}

/** Panelled white door between two narrow lights, with a fanlight and three steps. */
function entrance({ ctx, near, low }, wall, { s, w, y, h }) {
  // The upper steps are narrower, so each one stands inside the step below it.
  for (let k = 0; k < 3; k++) {
    const [half, out, top] = [0.85 + k * 0.28, 0.4 + k * 0.32, y - 0.02 - k * 0.15]
    ctx.plaster.box(wall, s - half, s + half, low, top, 0, out, GRANITE, { topColour: rgb('#c2bfba') })
  }
  if (!near) return
  const box = (a, b, y0, y1, d0 = -0.18, d1 = -0.1) => ctx.paint.box(wall, s + a, s + b, y0, y1, d0, d1, WHITE)
  const [half, lintel] = [w / 2, y + 2.35]
  for (const sign of [-1, 1]) {
    const mirror = (a, b, ...rest) => box(Math.min(a * sign, b * sign), Math.max(a * sign, b * sign), ...rest)
    mirror(half - 0.07, half, y, y + h)
    mirror(0.42, 0.52, y, lintel)
    mirror(0.3, 0.42, y, lintel, -0.17, -0.07)
    mirror(0.52, half, y, y + 0.7)
    for (const t of [0.35, 0.65]) mirror(0.52, half, y + 0.7 + (2.35 - 0.7) * t, y + 0.73 + (2.35 - 0.7) * t)
  }
  box(-half, half, lintel, lintel + 0.13, -0.18, -0.04)
  box(-half, half, y + h - 0.08, y + h)
  box(-0.42, 0.42, y, y + 0.9, -0.17, -0.07)
  box(-0.42, 0.42, lintel - 0.12, lintel, -0.17, -0.07)
  // Raised cross on the lower panel.
  box(-0.2, 0.2, y + 0.4, y + 0.54, -0.07, -0.04)
  box(-0.07, 0.07, y + 0.26, y + 0.68, -0.07, -0.04)
  oval(ctx, wall, s, y + 1.85, 0.33, 0.24)
  ctx.metal.box(wall, s + 0.32, s + 0.4, y + 1, y + 1.06, -0.07, 0, IRON)
  for (const sign of [-1, 1]) ctx.plaster.box(wall, s + sign * (half + 0.07) - 0.07, s + sign * (half + 0.07) + 0.07, y, y + h, 0, 0.06, WHITE)
  ctx.plaster.box(wall, s - half - 0.14, s + half + 0.14, y + h, y + h + 0.12, 0, 0.09, WHITE)
  // The fanlight is dark, with the name of the museum in thin letters.
  plain(ctx.paint, wall, s - half + 0.07, s + half - 0.07, lintel + 0.13, y + h - 0.08, IRON, -0.17)
  lettering(ctx.paint, wall, 'Art Museum', { s, y: lintel + 0.24, height: 0.24, width: 1.15, weight: 0.09, lean: 0.25, d: -0.165, depth: 0.01, colour: SHADE, sides: false })
}

/** The number, the handrail and the small plates on the right of the door. */
function plates(ctx, wall, middle) {
  const round = (s, y, rs, ry, colour, d) => ctx.paint.poly(Array.from({ length: 18 }, (_, k) => wall.at(s + Math.cos((k / 9) * Math.PI) * rs, y + Math.sin((k / 9) * Math.PI) * ry, d)), [wall.n[0], 0, wall.n[1]], colour)
  round(middle, 3.82, 0.17, 0.2, WHITE, 0.1)
  round(middle, 3.82, 0.15, 0.18, rgb('#4a1f1d'), 0.105)
  lettering(ctx.paint, wall, '18', { s: middle, y: 3.74, height: 0.17, d: 0.106, depth: 0.004, colour: WHITE, sides: false })
  const right = middle - 3.12
  ctx.plaster.box(wall, right - 0.36, right + 0.36, 3.0, 3.42, 0, 0.04, SHADE)
  round(right, 2.55, 0.13, 0.13, rgb('#8fa0b0'), 0.03)
  ctx.metal.box(wall, right - 0.13, right + 0.13, 1.75, 2.0, 0, 0.03, BRASS)
  const slope = [[1.35, 0.95], [1.95, 0.5]].map(([s, y]) => [middle + s, y])
  for (const side of [0, 0.035]) ctx.metal.poly([wall.at(slope[0][0], slope[0][1], 0.12 - side), wall.at(slope[1][0], slope[1][1], 0.12 - side), wall.at(slope[1][0], slope[1][1] + 0.05, 0.12), wall.at(slope[0][0], slope[0][1] + 0.05, 0.12)], [wall.n[0], 0, wall.n[1]], SHADE)
  for (const [s, y] of slope) ctx.metal.box(wall, s - 0.02, s + 0.02, y, y + 0.05, 0, 0.12, IRON)
}

function oval(ctx, wall, s, y, rs, ry) {
  const p = (k, grow) => wall.at(s + Math.cos((k / 16) * Math.PI * 2) * (rs + grow), y + Math.sin((k / 16) * Math.PI * 2) * (ry + grow), -0.08)
  for (let k = 0; k < 16; k++) ctx.paint.poly([p(k, 0), p(k + 1, 0), p(k + 1, 0.06), p(k, 0.06)], [wall.n[0], 0, wall.n[1]], WHITE)
}

/** Lit display case. The posters of the museum belong to it, so these are our own with the same layout. */
function poster({ ctx, near }, wall, o, draw) {
  ctx.glow.poly(outline(o).map(([s, y]) => wall.at(s, y, 0.05)), [wall.n[0], 0, wall.n[1]], POSTER)
  if (!near) return
  const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
  for (const [a, z, y0, y1] of [[l - 0.08, l, b, t], [r, r + 0.08, b, t], [l - 0.08, r + 0.08, t, t + 0.08], [l - 0.08, r + 0.08, b - 0.08, b]]) ctx.paint.box(wall, a, z, y0, y1, 0, 0.12, WHITE)
  ctx.metal.box(wall, l - 0.09, r + 0.09, b - 0.11, b - 0.08, 0, 0.13, SLATE)
  // `s` grows to the left of a viewer, and a poster counts from its left edge.
  draw(ctx, (text, x, y, width, height, hex, weight = 0.12, d = 0.056) => lettering(ctx.paint, wall, text, { s: r - x - width / 2, y: b + y, height, width, weight, d, depth: 0.003, colour: rgb(hex), sides: false }), (x, y, size, hex) => {
    ctx.paint.poly(Array.from({ length: 8 }, (_, k) => wall.at(r - x + Math.cos((k / 4) * Math.PI) * size, b + y + Math.sin((k / 4) * Math.PI) * size, 0.054)), [wall.n[0], 0, wall.n[1]], rgb(hex))
  })
}

function letterPoster(_, write) {
  write('TARTMUS', 0.08, 1.82, 0.36, 0.06, '#4a4440')
  for (const [dx, dy, d, dark] of [[0.025, -0.025, 0.054, true], [0, 0, 0.058, false]]) {
    write('Lumi ja valgus', 0.17 + dx, 1.57 + dy, 0.9, 0.11, dark ? '#1b2c3a' : '#4aa0d8', 0.17, d)
    write('TALVE', 0.17 + dx, 1.17 + dy, 0.9, 0.29, dark ? '#20301f' : '#8cc46a', 0.24, d)
    write('LINN', 0.27 + dx, 0.8 + dy, 0.7, 0.29, dark ? '#20301f' : '#8cc46a', 0.24, d)
    write('Snow and light', 0.17 + dx, 0.6 + dy, 0.9, 0.1, dark ? '#1b2c3a' : '#4aa0d8', 0.17, d)
  }
  write('Raekoja plats 18', 0.35, 0.16, 0.55, 0.045, '#4a4440')
}

function flowerPoster(_, write, dot) {
  write('TARTMUS', 0.08, 1.82, 0.36, 0.06, '#4a4440')
  write('Talve lilled', 0.2, 1.55, 0.78, 0.13, '#6a625c', 0.09)
  write('Winter flowers', 0.25, 1.4, 0.55, 0.07, '#8a8078', 0.09)
  const random = rng(18)
  for (let k = 0; k < 70; k++) {
    const [turn, far] = [random.range(0, Math.PI * 2), Math.sqrt(random()) * 0.33]
    dot(0.62 + Math.cos(turn) * far, 0.88 + Math.sin(turn) * far * 0.95, random.range(0.025, 0.06), ['#7d8a58', '#9aa56c', '#d9cdb4', '#c56f86', '#e3b9a8', '#b2355a'][Math.floor(random() * 6)])
  }
  for (const [y, size] of [[0.5, 0.13], [0.4, 0.14], [0.3, 0.12]]) dot(0.62, y, size, '#8d8672')
}

function balcony({ ctx, near }, wall, s) {
  const [half, out, top] = [1.3, 1.05, 4.7]
  ctx.plaster.box(wall, s - half, s + half, top - 0.16, top, 0, out, WHITE, { topColour: SNOW })
  ctx.plaster.box(wall, s - half + 0.1, s + half - 0.1, top - 0.3, top - 0.16, 0, out - 0.1, WHITE)
  for (const sign of [-1, 1]) {
    // Curved bracket, drawn as steps that get shorter towards the foot.
    const at = s + sign * (half - 0.3)
    const curve = [[0.9, top - 0.3], [0.82, top - 0.5], [0.5, top - 0.62], [0.32, top - 0.85], [0.24, top - 1.12], [0, top - 1.16]]
    const n = [wall.r[0], 0, wall.r[1]]
    for (const e of [-1, 1]) for (let k = 1; k < curve.length; k++) {
      ctx.plaster.poly([wall.at(at + e * 0.12, curve[k - 1][1], 0), wall.at(at + e * 0.12, curve[k - 1][1], curve[k - 1][0]), wall.at(at + e * 0.12, curve[k][1], curve[k][0]), wall.at(at + e * 0.12, curve[k][1], 0)], n.map((v) => v * e), WHITE)
    }
    for (let k = 1; k < curve.length; k++) {
      const points = [[-1, k - 1], [1, k - 1], [1, k], [-1, k]].map(([e, j]) => wall.at(at + e * 0.12, curve[j][1], curve[j][0]))
      const up = faceNormal(points)
      ctx.plaster.poly(points, up[1] > 0 ? up.map((v) => -v) : up, WHITE)
    }
  }
  const [rail, edge] = [top + 1, out - 0.07]
  const runs = [
    { length: half * 2 - 0.1, at: (t, y, d) => wall.at(s - half + 0.05 + t, y, edge + d), r: wall.r, n: wall.n },
    ...[-1, 1].map((sign) => ({ length: edge, at: (t, y, d) => wall.at(s + sign * (half - 0.05 + d), y, t), r: wall.n, n: wall.r.map((v) => v * sign) })),
  ]
  for (const run of runs) {
    for (const y of near ? [top + 0.08, rail - 0.16, rail] : [rail]) ctx.paint.box(run, 0, run.length, y - 0.02, y + 0.02, -0.02, 0.02, IRON)
    if (near) for (let t = 0; t <= run.length + 0.01; t += run.length / Math.round(run.length / 0.12)) ctx.paint.box(run, t - 0.009, t + 0.009, top, rail, -0.009, 0.009, IRON)
  }
  if (near) for (const run of runs) for (let t = 0.12; t < run.length; t += 0.24) {
    ctx.paint.add(RING, new THREE.Matrix4().makeRotationY(Math.atan2(run.n[0], run.n[1])).setPosition(...run.at(t, rail - 0.08, 0)), IRON)
  }
  ctx.snow.box(runs[0], 0, runs[0].length, rail + 0.02, rail + 0.05, -0.025, 0.025, SNOW)
}

/** Long wall onto a side street. `from` turns a distance from the square into one along the wall. */
function side(c, wall, from) {
  const { ctx, near, random } = c
  const { plinth, string, relief, frieze } = LEVEL
  const edges = [...BAYS.edges, wall.length]
  const span = (a, b) => [from(a), from(b)].sort((p, q) => p - q)
  const ground = []
  footing(c, wall)
  BAYS.windows.forEach((at, k) => {
    const [s0, s1] = span(edges[k], edges[k + 1])
    const closed = k === BAYS.closed
    const o = { s: from(at), w: 1.05, y: 1.35, h: 1.85 }
    ground.push(o)
    pane(c, wall, { s0, s1, y0: plinth, y1: string }, o, closed, STONE, lit(random, 0.35))
    WINDOWS.forEach(({ y, h }, level) => {
      pane(c, wall, { s0, s1, y0: level ? relief : string, y1: level ? frieze : relief }, { s: from(at), w: 1.15, y, h }, closed, PINK, lit(random))
    })
    if (k >= BAYS.middle[0] && k < BAYS.middle[1]) {
      if (near) gable(ctx, wall, from(at), 1.9, 7.95, 0.62, 0.3, WHITE, WHITE)
    } else if (near) meander(ctx, wall, span(edges[k] + 0.55, edges[k + 1] - 0.45), relief)
  })
  courses(c, wall, ground)
  if (near) balustrade(ctx, wall, span(edges[BAYS.middle[0]] + 0.4, edges[BAYS.middle[1]] - 0.4))
  // The three middle bays have no pilasters between them.
  pilaster(c, wall, ...span(0, 0.45), 0.16, 3)
  for (const k of [1, 2, 3, 6, 7, 8]) pilaster(c, wall, ...span(edges[k] - 0.22, edges[k] + 0.22), 0.09, 3)
  pilaster(c, wall, ...span(wall.length - 0.75, wall.length - 0.35), 0.09, 3)
  if (near) downpipe(ctx, wall, from)
}

/** Relief panel with a broken key pattern between the floors. */
function meander(ctx, wall, [s0, s1], y) {
  ctx.plaster.box(wall, s0, s1, y, y + 0.5, 0, 0.04, WHITE)
  const count = Math.round((s1 - s0) / 0.36)
  const step = (s1 - s0) / count
  for (let k = 0; k < count; k++) {
    const s = s0 + k * step
    plain(ctx.plaster, wall, s + step * 0.15, s + step * 0.6, y + 0.1, y + 0.19, SHADE, 0.046)
    plain(ctx.plaster, wall, s + step * 0.45, s + step * 0.9, y + 0.31, y + 0.4, SHADE, 0.046)
  }
}

function balustrade(ctx, wall, [s0, s1]) {
  const { floor } = LEVEL
  ctx.plaster.box(wall, s0, s1, floor, floor + 0.08, 0, 0.2, WHITE)
  ctx.plaster.box(wall, s0, s1, floor + 0.42, floor + 0.52, 0, 0.2, WHITE, { topColour: SNOW })
  const count = Math.round((s1 - s0) / 0.3)
  for (let k = 0; k <= count; k++) {
    const s = s0 + 0.07 + (k / count) * (s1 - s0 - 0.14)
    ctx.plaster.box(wall, s - 0.06, s + 0.06, floor + 0.08, floor + 0.42, 0.04, 0.16, WHITE)
  }
}

function downpipe(ctx, wall, from) {
  const [s, { eaves, string }] = [from(0.6), LEVEL]
  ctx.paint.box(wall, s - 0.06, s + 0.06, 0.2, string, 0.08, 0.2, WHITE)
  ctx.paint.box(wall, s - 0.06, s + 0.06, string, eaves - 0.9, 0.18, 0.3, WHITE)
  // The top bends out to the gutter.
  const [a, b] = [[eaves - 0.9, 0.24], [eaves - 0.05, 0.72]]
  for (const [e, n] of [[-0.06, -1], [0.06, 1]]) ctx.paint.poly([wall.at(s + e, a[0], a[1] - 0.06), wall.at(s + e, a[0], a[1] + 0.06), wall.at(s + e, b[0], b[1] + 0.06), wall.at(s + e, b[0], b[1] - 0.06)], [wall.r[0] * n, 0, wall.r[1] * n], WHITE)
  ctx.paint.poly([wall.at(s - 0.06, a[0], a[1] + 0.06), wall.at(s + 0.06, a[0], a[1] + 0.06), wall.at(s + 0.06, b[0], b[1] + 0.06), wall.at(s - 0.06, b[0], b[1] + 0.06)], [wall.n[0], 0, wall.n[1]], WHITE)
}

/**
 * The house leans past the west corner of its neighbour, so the back wall shows
 * there. It stands a little inside the neighbour to leave no gap.
 */
function back({ ctx, low }, wall) {
  plain(ctx.plaster, wall, 0, wall.length, low, LEVEL.eaves, PINK, 0)
  for (const [s, sign] of [[0, -1], [wall.length, 1]]) {
    ctx.plaster.poly([wall.at(s, low, 0), wall.at(s, low, 0.35), wall.at(s, LEVEL.eaves, 0.35), wall.at(s, LEVEL.eaves, 0)], [wall.r[0] * sign, 0, wall.r[1] * sign], PINK)
  }
  ctx.plaster.poly([wall.at(0, LEVEL.eaves, 0.02), wall.at(wall.length, LEVEL.eaves, 0.02), wall.at(wall.length / 2, LEVEL.ridge, 0.02)], [wall.n[0], 0, wall.n[1]], PINK)
}

function mouldings({ ctx, near, base }, { ring, order, front, west, east }) {
  const skip = (i) => i === order[2]
  const { string, floor, architrave, frieze, cornice, eaves } = LEVEL
  const around = (builder, profile, colour) => band(builder, ring, base, profile, colour, skip)
  around(ctx.plaster, [[0, string - 0.02], [0.08, string + 0.06], [0.1, string + 0.22], [0.24, string + 0.32], [0.24, floor - 0.02]], WHITE)
  around(ctx.snow, [[0.25, floor - 0.03], [0.22, floor + 0.03], [0, floor + 0.05]], SNOW)
  around(ctx.plaster, [[0.06, architrave], [0.06, frieze - 0.1], [0.13, frieze - 0.06], [0.13, frieze], [0, frieze + 0.02]], WHITE)
  around(ctx.plaster, [[0, frieze], [0, cornice]], PINK)
  around(ctx.plaster, [[0, cornice - 0.08], [0.14, cornice - 0.04], [0.16, cornice + 0.05], [0.56, cornice + 0.09], [0.56, cornice + 0.24], [0.7, eaves - 0.08], [0.72, eaves]], WHITE)
  if (!near) return
  around(ctx.paint, [[0.72, eaves - 0.05], [0.8, eaves], [0.8, eaves + 0.1], [0.7, eaves + 0.1]], SLATE)
  for (const wall of [front, west, east]) triglyphs(ctx, wall)
}

function triglyphs({ plaster }, wall) {
  const { frieze, cornice } = LEVEL
  const count = Math.round(wall.length / 0.88)
  for (let k = 0; k < count; k++) {
    const s = 0.4 + (k / (count - 1)) * (wall.length - 0.8)
    plaster.box(wall, s - 0.17, s + 0.17, frieze + 0.02, cornice - 0.08, 0, 0.07, WHITE)
    for (const ds of [-0.057, 0.057]) plain(plaster, wall, s + ds - 0.02, s + ds + 0.02, frieze + 0.05, cornice - 0.16, SHADE, 0.075)
    plaster.box(wall, s - 0.17, s + 0.17, frieze - 0.17, frieze - 0.12, 0.06, 0.12, WHITE)
    // Flat block under the cornice.
    plaster.box(wall, s - 0.19, s + 0.19, cornice - 0.01, cornice + 0.08, 0.14, 0.5, WHITE)
  }
}

/** Hipped at the square and closed by the neighbour at the back. */
function roof({ ctx, near }, { front, west, east, back }) {
  const { eaves, ridge } = LEVEL
  const y = eaves + 0.08
  const over = 0.74
  const corner = (wall, s) => wall.at(s, y, over)
  const [fw, fe] = [front.at(front.length + over, y, over), front.at(-over, y, over)]
  const [bw, be] = [corner(west, west.length + 0.3), corner(east, -0.3)]
  const peak = front.at(front.length / 2, ridge, -5.2)
  const end = back.at(back.length / 2, ridge, 0.3)
  for (const points of [[fe, fw, peak], [fw, bw, end], [fw, end, peak], [be, fe, peak], [be, peak, end]]) ctx.roof.poly(points, faceNormal(points), GREY_ROOF)
  if (!near) return
  dormer(ctx, front, { s: front.length / 2, d: 1.35, y: eaves + 1.0 })
}

function dormer(ctx, wall, { s, d, y }) {
  const [half, h] = [0.32, 0.62]
  ctx.paint.box(wall, s - half, s + half, y - 0.4, y + h, -d - 1.6, -d, GREY_ROOF, { topColour: SNOW })
  plain(ctx.paint, wall, s - half + 0.1, s + half - 0.1, y + 0.1, y + h - 0.1, IRON, -d + 0.01)
  ctx.snow.box(wall, s - half - 0.06, s + half + 0.06, y + h, y + h + 0.1, -d - 1.6, -d + 0.08, SNOW)
}
