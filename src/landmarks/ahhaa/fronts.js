import { SNOW } from '../../city/building.js'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { columnAt, curtain, face, flatRoof, pane, plainSeed } from '../parts/building.js'
import { SANS, arc } from '../parts/glyphs.js'
import { lettering } from '../parts/lettering.js'
import { disc, poster } from '../parts/shapes.js'
import { bar, lerp, steps } from '../parts/span.js'
import { COOL, DARK, DOORS, DOT, FOOT, FRONT, GREY, HOUSE, BULB, LAMP, LONG, RED, ROOF, SHORT, STEEL, WHITE, plainWalls } from './plan.js'

const BRICK = rgb('#9a5a45')
const GREEN = [0.012, 0.032, 0.034]
const MULLION = rgb('#9aa3a5')
const MESH = [0.13, 0.13, 0.14]
const FLOOR = -4.9
/** A room without curtains or book shelves. */
const HALL = plainSeed(rng(3), false)
/** Two circles in one outline, and a third circle: the sign of the centre. */
const MARK = [1.55, [...arc(0.75, 0.78, 0.26, 0.26, -10, 200), ...arc(0.42, 0.5, 0.1, 0.1, 20, -60), ...arc(0.28, 0.22, 0.26, 0.26, 120, 330), ...arc(0.66, 0.36, 0.16, 0.16, 180, 100), [0.9, 0.55], [1.006, 0.735]], arc(1.2, 0.24, 0.24, 0.24, 0, 360)]
const FONT = { ...SANS, '*': MARK }

/** Concrete with white dots and a few round windows. */
function dotted(ctx, wall, s0, s1, y0, y1, random, { far, windows = 0 }) {
  face(ctx.plaster, wall, s0, s1, y0, y1, GREY)
  const L = s1 - s0
  for (let k = 0; k < windows; k++) {
    const [s, y, r] = [s0 + (L * (k + 0.3 + random() * 0.4)) / windows, lerp(-2.6, 2, random()), 0.42 + random() * 0.3]
    disc(ctx.glow, wall, { s, y, r, d: 0.05, colour: random() < 0.6 ? [0.75, 0.08, 0.05] : [1, 0.62, 0.12], parts: far ? 8 : 20 })
    if (!far) disc(ctx.metal, wall, { s, y, r: r + 0.1, inner: r, d: 0.06, colour: STEEL, parts: 20 })
  }
  if (far) return
  // The dots have their own numbers, because a distant wall has no dots and must light the same windows.
  const own = rng(Math.round(L * 100))
  for (let k = 0; k < L * 1.5; k++) {
    const r = 0.09 + own() ** 3 * 0.26
    disc(ctx.plaster, wall, { s: s0 + r + 0.1 + own() * (L - 2 * r - 0.2), y: lerp(-4.4, y1 - r - 0.2, own()), r, d: 0.02, colour: DOT, parts: 12 })
  }
  for (let s = s0 + 5; s < s1 - 1; s += 5) ctx.plaster.box(wall, s - 0.02, s + 0.02, y0, y1, 0, 0.012, STEEL)
}

const glass = (ctx, wall, s0, s1, options) => {
  face(ctx.plaster, wall, s0, s1, FOOT, FLOOR + 0.5, GREY)
  curtain(ctx, wall, { s0, s1, y0: FLOOR + 0.5, y1: ROOF, floors: 2, bay: 1.9, spandrel: 0.2, sky: GREEN, colour: MULLION, lit: 0.55, levels: [0.25, 0.7], run: 5, shelves: false, ...options })
}

const brick = (ctx, wall, s0, s1, y0, y1) => {
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.4)
  face(ctx.plaster, wall, s0, s1, y0, y1, BRICK, 0.06)
  ctx.plaster.surface = 0
}

/** The order of glass, concrete and brick is from a photo of the square. */
export function square(ctx, random, far) {
  const L = FRONT.length
  glass(ctx, FRONT, 0, 2.3, { random, far, lit: 1, levels: [0.9, 1] })
  dotted(ctx, FRONT, 2.3, 8.3, FOOT, ROOF, random, { far })
  glass(ctx, FRONT, 8.3, 29.5, { random, far })
  brick(ctx, FRONT, 17.5, 29.5, FOOT, -0.9)
  brick(ctx, FRONT, 29.5, L, FOOT, ROOF)
  ctx.plaster.box(FRONT, 17.5, 29.5, -0.95, -0.85, 0, 0.12, GREY)
  for (const [s, y, w, h, level] of [[19.6, -4, 1.4, 2.2, 0.8], [24.6, -4, 1.4, 2.2, 0.03], [30.6, -4, 1.4, 2.2, 0.7], [34.6, -4, 2.2, 2.2, 0.8], [30.8, 0.2, 1, 2.4, 0.5], [36, 0.2, 1, 2.4, 0.03]]) {
    pane(ctx, FRONT, s, s + w, y, y + h, HALL, level, 0.09)
    if (!far) for (const x of [s - 0.05, s + w]) ctx.metal.box(FRONT, x, x + 0.05, y, y + h, 0.06, 0.14, DARK)
  }
  for (const s of [18.6, 22.6, 27.4, 33.2, 38.4]) {
    ctx.metal.box(FRONT, s - 0.12, s + 0.12, -2.1, -1.8, 0.06, 0.24, DARK)
    ctx.bulbs.add(...FRONT.at(s, -1.7, 0.2), BULB, 0.12)
    ctx.field.add(...FRONT.at(s, -1.6, 0.9), LAMP, 7, 7)
  }
  // The name stands on a metal mesh in front of the glass.
  const [a, b, y0, y1] = [11.2, 29.4, 0.1, ROOF + 1.15]
  face(ctx.glow, FRONT, a, b, y0, y1, MESH, 0.75)
  const back = { ...FRONT, n: FRONT.n.map((v) => -v), at: (s, y, d) => FRONT.at(s, y, -d) }
  face(ctx.metal, back, a, b, ROOF - 0.1, y1, STEEL, -0.72)
  lettering(ctx.glow, FRONT, '*AHHAA', { s: (a + b) / 2, y: y0 + 1.3, height: 2.3, width: 15, gap: 0.36, weight: 0.2, d: 0.78, depth: 0.05, colour: [0.8, 0.05, 0.02], font: FONT, sides: false })
  if (!far) for (const s of steps(a, b, 9)) ctx.metal.box(FRONT, s - 0.03, s + 0.03, y0, y1, 0.02, 0.74, MULLION)
  ctx.field.add(...FRONT.at(16, 1.5, 3.5), COOL, 18, 13)
  ctx.field.add(...FRONT.at(25, 1.5, 3.5), COOL, 18, 13)
}

/** The main door is below a wide roof on columns. */
export function entrance(ctx, random, far) {
  glass(ctx, DOORS, 0, DOORS.length, { random, far, lit: 1, levels: [0.7, 0.95] })
  const roof = [[668, 389.9], [663, 397.6], [661, 399.3], [651, 388], [659.6, 380.3]]
  canopy(ctx, roof, 4.15, 4.75)
  for (const [x, z] of [[652.6, 388.1], [660.9, 397.5], [659.5, 381.9]]) {
    columnAt(ctx.metal, [x, FOOT, z], 4.2, 0.16, STEEL, far ? 5 : 10)
    ctx.colliders.push({ x, z, r: 0.3 })
  }
  // A dark box with a screen hangs below the roof. The picture on the screen is made up.
  const [m, n] = [[654.4, 387.3], [660.2, 393.8]]
  const wall = { ...LONG, at: (s, y, d = 0) => [m[0] + LONG.r[0] * s + LONG.n[0] * d, y, m[1] + LONG.r[1] * s + LONG.n[1] * d] }
  const L = Math.hypot(n[0] - m[0], n[1] - m[1])
  ctx.metal.box(wall, 0, L, 0, 4.15, -4.6, 0, DARK, { back: true })
  poster(ctx, wall, { s0: 1, s1: L - 1, y0: 0.6, y1: 3.4, d: 0.02, depth: 0.08, picture: 'ball' })
  for (const k of [2, 6]) {
    ctx.field.add(...wall.at(k, -0.9, -2), LAMP, 11, 9)
    ctx.bulbs.add(...wall.at(k, -0.06, -2), BULB, 0.16)
  }
}

function canopy(ctx, ring, y0, y1, edge = DARK) {
  ctx.snow.concave(ring.map(([x, z]) => [x, y1, z]), [0, 1, 0], SNOW)
  ctx.metal.concave(ring.map(([x, z]) => [x, y0, z]), [0, -1, 0], STEEL)
  const turn = Math.sign(ring.reduce((sum, [x, z], i) => sum + x * ring[(i + 1) % ring.length][1] - z * ring[(i + 1) % ring.length][0], 0))
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const k = Math.hypot(q[0] - p[0], q[1] - p[1])
    ctx.metal.poly([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [(turn * (q[1] - p[1])) / k, 0, (turn * (p[0] - q[0])) / k], edge)
  })
}

// Places along the promenade front, from the photo of this side and the 3D building model.
const LIFT = [12.3, 15.6]
const TOWER = [16, 19.8]
const BAY = [23.2, 32]
const TERRACE = [38.5, 71]
const TERRACE_Y = -0.9

export function promenade(ctx, random, far) {
  const L = LONG.length
  glass(ctx, LONG, 0, 52, { random, far })
  for (const [wall, s0, s1] of [[LONG, 52, L], [SHORT, 0, SHORT.length]]) {
    dotted(ctx, wall, s0, s1, FOOT, ROOF, random, { far })
    curtain(ctx, wall, { s0, s1, y0: TERRACE_Y, y1: ROOF, floors: 1, bay: 1.9, spandrel: 0, random, lit: 0.8, levels: [0.35, 0.6], run: 5, shelves: false, colour: MULLION, far, d: 0.04 })
  }
  tower(ctx, random, far)
  bay(ctx, random, far)
  terrace(ctx, far)
}

/** Glass lift beside a white stair tower with round ends. */
function tower(ctx, random, far) {
  const [a, b] = LIFT
  const top = 11.6
  const box = { ...LONG, at: (s, y, d = 0) => LONG.at(s, y, d + 1.4) }
  for (const [s0, s1, wall] of [[a, b, box], [0, 4.4, { ...LONG, r: LONG.n, n: LONG.r.map((v) => -v), at: (s, y, d = 0) => LONG.at(a - d, y, s - 3) }], [0, 4.4, { ...LONG, r: LONG.n, n: LONG.r, at: (s, y, d = 0) => LONG.at(b + d, y, s - 3) }]]) {
    for (let k = 0; k < 4; k++) pane(ctx, wall, s0, s1, lerp(FOOT + 0.7, top, k / 4), lerp(FOOT + 0.7, top, (k + 1) / 4), HALL, 0.3 + 0.15 * (k % 2))
    if (!far) for (const y of steps(FOOT + 0.7, top, 8)) ctx.metal.box(wall, s0, s1, y - 0.05, y + 0.05, 0, 0.07, MULLION)
    for (const s of [s0, s1]) ctx.metal.box(wall, s - 0.06, s + 0.06, FOOT, top + 0.05, -0.06, 0.08, MULLION)
  }
  ctx.plaster.box(LONG, a, b, top, top + 0.15, -3, 1.4, WHITE, { back: true, topColour: SNOW })
  ctx.plaster.box(LONG, a, b, ROOF - 0.2, top, -3, -2.9, WHITE, { back: true })
  const [half, middle] = [(TOWER[1] - TOWER[0]) / 2, (TOWER[0] + TOWER[1]) / 2]
  const parts = far ? 5 : 14
  const round = (d, sign) => steps(0, Math.PI, parts).map((t) => [middle - Math.cos(t) * half * sign, d + Math.sin(t) * half * sign])
  const line = [...round(1.2, 1), ...round(-6, -1)]
  line.forEach(([s, d], i) => {
    const [p, q] = line[(i + 1) % line.length]
    const [ds, dd] = [p - s, q - d]
    const k = Math.hypot(ds, dd)
    // The outline goes from the low end of s across the front, so the open side is on this hand.
    const n = [LONG.r[0] * -dd + LONG.n[0] * ds, 0, LONG.r[1] * -dd + LONG.n[1] * ds].map((v) => v / k)
    ctx.plaster.poly([LONG.at(s, FOOT, d), LONG.at(p, FOOT, q), LONG.at(p, top, q), LONG.at(s, top, d)], n, WHITE)
  })
  ctx.snow.concave(line.map(([s, d]) => LONG.at(s, top, d)), [0, 1, 0], SNOW)
  const front = { ...LONG, at: (s, y, d = 0) => LONG.at(s, y, d + 1.2 + half) }
  disc(ctx.glow, front, { s: middle, y: 9.6, r: 0.45, d: 0.03, colour: [0.55, 0.06, 0.08], parts: 14 })
  pane(ctx, front, middle - 0.9, middle + 0.9, -4.9, -2.5, HALL, 0.6, 0.02)
  ctx.metal.box(front, middle - 1.05, middle + 1.05, -2.5, -2.3, -0.5, 0.2, STEEL)
  // Glass bridge from the stairs to the planetarium.
  const [s0, s1] = [TOWER[1] - 0.2, 27]
  for (const [d, sign] of [[-1.2, 1], [-3.8, -1]]) {
    const wall = { ...LONG, n: LONG.n.map((v) => v * sign), at: (s, y, e = 0) => LONG.at(s, y, d + e * sign) }
    pane(ctx, wall, s0, s1, 7.9, 10.6, HALL, 0.5)
    if (!far) for (const s of steps(s0, s1, 3)) ctx.metal.box(wall, s - 0.04, s + 0.04, 7.9, 10.6, 0, 0.07, MULLION)
  }
  ctx.metal.box(LONG, s0, s1, 7.6, 7.9, -3.85, -1.15, STEEL, { back: true })
  ctx.metal.box(LONG, s0, s1, 10.6, 10.8, -3.85, -1.15, STEEL, { back: true, topColour: SNOW })
  ctx.colliders.push({ ring: [[a, -2], [a, 1.4], [TOWER[0], 1.8], [middle, 1.2 + half], [TOWER[1], 1.8], [TOWER[1], -2]].map(([s, d]) => place(LONG.at(s, 0, d))) })
  ctx.field.add(...front.at(middle, -2.2, 1.6), LAMP, 9, 9)
}

const place = ([x, , z]) => [x, z]

/** Glass box with the big turning wheels. */
function bay(ctx, random, far) {
  const [a, b] = BAY
  const [y0, y1, d] = [-4.6, 4.4, 2]
  const front = { ...LONG, at: (s, y, e = 0) => LONG.at(s, y, e + d) }
  ctx.plaster.box(LONG, a, b, FOOT, y0, 0, d, GREY)
  curtain(ctx, front, { s0: a, s1: b, y0, y1, floors: 2, bay: 2.9, spandrel: 0, random, lit: 1, levels: [0.6, 0.6], shelves: false, colour: MULLION, far })
  for (const [s, sign] of [[a, -1], [b, 1]]) {
    const side = { r: LONG.n, n: LONG.r.map((v) => v * sign), at: (t, y, e = 0) => LONG.at(s + e * sign, y, t) }
    pane(ctx, side, 0, d, y0, y1, HALL, 0.5)
  }
  ctx.metal.box(LONG, a - 0.1, b + 0.1, ROOF - 0.2, y1 + 0.15, -0.1, 0, STEEL, { back: true })
  ctx.metal.box(LONG, a - 0.1, b + 0.1, y1, y1 + 0.15, 0, d + 0.1, STEEL, { topColour: SNOW })
  for (const [s, y, r] of [[27.8, -0.6, 3.1], [26.4, 1, 1.2], [29.8, -2.2, 1.4]]) disc(ctx.metal, front, { s, y, r, inner: r - 0.1, d: 0.1, colour: WHITE, parts: far ? 12 : 36 })
  ctx.colliders.push({ ring: [[a, 0], [a, d], [b, d], [b, 0]].map(([s, e]) => place(LONG.at(s, 0, e))) })
  ctx.field.add(...front.at((a + b) / 2, -1.5, 2.5), COOL, 14, 11)
}

/** Terrace of the café on slanting columns, below a thin roof. Both go around the end of the house. */
function terrace(ctx, far) {
  const [a, b] = TERRACE
  const [D, BACK] = [4.2, -6.4]
  const ring = (points) => points.map(([s, d]) => place(LONG.at(s, 0, d)))
  canopy(ctx, ring([[a, 0], [a, D], [b, D], [b, BACK], [62, BACK], [LONG.length, 0]]), TERRACE_Y - 0.35, TERRACE_Y, STEEL)
  canopy(ctx, ring([[a - 1.4, -0.5], [a - 1.4, D + 0.6], [b + 1, D + 0.6], [b + 1, BACK - 1.2], [62.6, BACK - 1.2], [58, -0.5]]), 4.35, 4.85)
  for (const [s0, s1, d0, d1] of [[a, b, D - 0.08, D], [b - 0.08, b, BACK, D - 0.08], [62.2, b - 0.08, BACK, BACK + 0.08]]) {
    ctx.pane.box(LONG, s0 + 0.02, s1 - 0.02, TERRACE_Y + 0.1, TERRACE_Y + 1.05, d0 + 0.02, d1 - 0.02, [0.16, 0.22, 0.24], { back: true })
    ctx.metal.box(LONG, s0, s1, TERRACE_Y + 1.05, TERRACE_Y + 1.1, d0, d1, STEEL, { back: true })
  }
  // The foot and the head of each column. The footpath passes between those at 60 and at 67 m.
  for (const [s0, s1, d] of [[a + 1.8, a + 5, D - 0.5], [a + 8.6, a + 5.6, D - 0.5], [50, 50, D - 0.5], [55, 55, D - 0.5], [60, 60, D - 0.5], [67.4, 70, D - 0.5], [67.4, 70, BACK + 0.5]]) {
    bar(ctx.metal, LONG.at(s0, FOOT, d), LONG.at(s1, 4.4, d), 0.13, STEEL)
    const [x, , z] = LONG.at(s0, 0, d)
    ctx.colliders.push({ x, z, r: 0.35 })
  }
  for (const [s, d] of [...steps(a + 3, b - 3, 4).map((s) => [s, D / 2]), [67, -3.5]]) {
    ctx.bulbs.add(...LONG.at(s, 4.3, d), BULB, 0.14)
    ctx.field.add(...LONG.at(s, 2.6, d + 0.6), LAMP, 11, 9)
  }
  for (const s of steps(a + 6, b - 4, 3)) ctx.field.add(...LONG.at(s, -2.2, D / 2), LAMP, 8, 8)
}

export function sides(ctx, random, far) {
  for (const wall of plainWalls()) dotted(ctx, wall, 0, wall.length, FOOT, ROOF, random, { far, windows: Math.floor(wall.length / 7) })
  flatRoof(ctx, HOUSE, ROOF - 0.1, GREY, { rim: 0.2 })
  ctx.colliders.push({ ring: HOUSE })
}

/** Low roof over the way down to the car park, with an open end to the street. */
export function carPark(ctx, far) {
  const [a, b, c, d] = [[692.4, 350.8], [717.7, 367.3], [712.9, 372.6], [688.9, 356.2]]
  const y = -0.25
  ctx.snow.poly([a, b, c, d].map(([x, z]) => [x, y, z]), [0, 1, 0], SNOW)
  ctx.metal.poly([a, b, c, d].map(([x, z]) => [x, y - 0.5, z]), [0, -1, 0], GREY)
  const u = [(b[0] - a[0]) / 30.2, (b[1] - a[1]) / 30.2]
  const outer = { r: u, n: [u[1], -u[0]], at: (s, h, e = 0) => [a[0] + u[0] * s + u[1] * e, h, a[1] + u[1] * s - u[0] * e] }
  face(ctx.plaster, outer, 0, 30.2, FOOT - 1, y, GREY)
  const k = Math.hypot(d[0] - a[0], d[1] - a[1])
  const v = [(d[0] - a[0]) / k, (d[1] - a[1]) / k]
  const end = { r: v, n: [-u[0], -u[1]], at: (s, h, e = 0) => [a[0] + v[0] * s - u[0] * e, h, a[1] + v[1] * s - u[1] * e] }
  face(ctx.plaster, end, 0, k, -1.5, y, rgb('#3b4a8a'))
  lettering(ctx.glow, end, 'P', { s: 1.2, y: -1.25, height: 0.75, d: 0.02, depth: 0.03, colour: [0.8, 0.85, 1], sides: false })
  // The way down ends at a grey wall 5 m inside, because the ground of the town has no slope here.
  const back = { ...end, at: (s, h, e = 0) => end.at(s, h, e - 5) }
  face(ctx.plaster, back, 0, k, FOOT - 1, y, rgb('#8d8c88'))
  const inner = { r: u, n: [u[1], -u[0]], at: (s, h, e = 0) => [d[0] + u[0] * s + u[1] * e, h, d[1] + u[1] * s - u[0] * e] }
  face(ctx.plaster, { ...inner, n: [u[1], -u[0]] }, 0, 5, FOOT - 1, y, GREY, 0.03)
  face(ctx.plaster, { ...outer, n: [-u[1], u[0]], at: (s, h) => outer.at(s, h, -0.1) }, 0, 5, FOOT - 1, y, GREY)
  ctx.metal.box(end, 0.8, 4.2, -4.1, -4, -0.6, -0.5, RED, { back: true })
  ctx.bulbs.add(...end.at(k / 2, -0.85, -2.5), BULB, 0.16)
  ctx.field.add(...end.at(k / 2, -2, -1.5), LAMP, 12, 8)
  ctx.colliders.push({ ring: [a, b, c, d].map((p, i) => (i === 0 || i === 3 ? [p[0] + u[0] * 5, p[1] + u[1] * 5] : p)) }, { from: a, to: [a[0] + u[0] * 5, a[1] + u[1] * 5], r: 0.15 })
  if (!far) ctx.metal.box(outer, 0, 30.2, y, y + 0.08, 0, 0.06, STEEL)
}
