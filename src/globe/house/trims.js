import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { beam, rod } from '../../square/propFrame.js'
import { icicle } from '../magic/icicles.js'

export const SNOW = [0.8, 0.82, 0.92]
const IRON = rgb('#1f2028')
const GOLD = rgb('#d9a441')
const RED = rgb('#b3202c')
const FIR = ['#1f4a34', '#2a6142', '#173c2c'].map(rgb)
const lathe = (points, sides) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides)
const ball = new THREE.SphereGeometry(1, 7, 5)
/** Berries are 8 cm wide, so nobody sees their corners. */
const berry = new THREE.OctahedronGeometry(1)
/** A town has thousands of these tufts of fir. */
const tuft = new THREE.SphereGeometry(1, 5, 4)
const at = ([x, y, z], sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z)
const wallNormal = ({ n }) => [n[0], 0, n[1]]
const dim = (c, k) => c.map((v) => v * k)

/** A flat board on a wall: `points` as [along, height], with its front at `d1` and its edge. */
export function board(builder, wall, points, d0, d1, colour, { near = true } = {}) {
  const middle = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)
  // The front is a fan around the middle, because most of the outlines have corners that point inwards.
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]
    builder.poly([wall.at(...middle, d1), wall.at(...p, d1), wall.at(...q, d1)], wallNormal(wall), colour)
    if (!near) return
    const [ds, dy] = [q[0] - p[0], q[1] - p[1]]
    const side = Math.sign((p[0] - middle[0]) * dy - (p[1] - middle[1]) * ds) || 1
    builder.poly([wall.at(...p, d0), wall.at(...q, d0), wall.at(...q, d1), wall.at(...p, d1)], [wall.r[0] * dy * side, -ds * side, wall.r[1] * dy * side], dim(colour, 0.8))
  })
}

const HEART = [[0, -1], [0.62, -0.35], [0.98, 0.25], [0.8, 0.75], [0.42, 0.85], [0, 0.5], [-0.42, 0.85], [-0.8, 0.75], [-0.98, 0.25], [-0.62, -0.35]]
const STAR = Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? 0.42 : 1; return [Math.sin((i * Math.PI) / 8) * r, Math.cos((i * Math.PI) / 8) * r] })
const TULIP = [[-0.15, -1], [0.15, -1], [0.2, -0.3], [0.8, 0.2], [0.75, 0.95], [0.35, 0.5], [0, 1], [-0.35, 0.5], [-0.75, 0.95], [-0.8, 0.2], [-0.2, -0.3]]
/** What is painted on shutters and boards. A house uses one of them everywhere. */
export const PATTERNS = [HEART, STAR, TULIP]
const motif = (builder, wall, shape, s, y, size, d, colour) => board(builder, wall, shape.map(([a, b]) => [s + a * size, y + b * size]), d, d, colour, { near: false })

/** A pair of shutters of thick boards. `wide` is the width of each. */
export function shutters(ctx, wall, o, wide, { colour, pale, pattern }, near) {
  for (const side of [-1, 1]) {
    const edge = side < 0 ? o.s0 - 0.05 : o.s1 + 0.05
    const [s0, s1] = [Math.min(edge, edge + side * wide), Math.max(edge, edge + side * wide)]
    const [y0, y1, m] = [o.y0 - 0.02, o.y1 + 0.04, (s0 + s1) / 2]
    if (!near) { ctx.paint.poly([wall.at(s0, y0, 0.15), wall.at(s1, y0, 0.15), wall.at(s1, y1, 0.15), wall.at(s0, y1, 0.15)], wallNormal(wall), colour); continue }
    // The outer edge hangs away from the wall, as on an old hinge.
    const [near0, near1] = side < 0 ? [0.2, 0.13] : [0.13, 0.2]
    const points = [[s0, y0, near0], [s1, y0, near1], [s1, y1, near1], [m, y1 + wide * 0.22, (near0 + near1) / 2], [s0, y1, near0]]
    ctx.paint.poly(points.map((p) => wall.at(...p)), wallNormal(wall), colour)
    points.forEach((p, i) => { const q = points[(i + 1) % points.length]; ctx.paint.poly([wall.at(p[0], p[1], 0), wall.at(q[0], q[1], 0), wall.at(...q), wall.at(...p)], [wall.r[0] * (q[1] - p[1]), p[0] - q[0], wall.r[1] * (q[1] - p[1])], dim(colour, 0.7)) })
    for (const t of [0.1, 0.52, 0.86]) ctx.paint.box(wall, s0 + 0.05, s1 - 0.05, y0 + (y1 - y0) * t, y0 + (y1 - y0) * t + 0.07, 0.15, 0.225, dim(colour, 1.35))
    for (const t of [0.34, 0.72]) motif(ctx.paint, wall, pattern, m, y0 + (y1 - y0) * t, wide * 0.27, 0.215, pale)
  }
}

/** A carved board with a curved top above a window, with a snow cap. */
export function crown(ctx, wall, o, { colour, pale, pattern }, near) {
  const [s, half, y] = [(o.s0 + o.s1) / 2, (o.s1 - o.s0) / 2 + 0.26, o.y1 + 0.06]
  const line = [[-1, 0], [1, 0], [1, 0.17], [0.86, 0.2], [0.72, 0.34], [0.45, 0.38], [0.2, 0.62], [0, 0.7], [-0.2, 0.62], [-0.45, 0.38], [-0.72, 0.34], [-0.86, 0.2], [-1, 0.17]]
  const points = (near ? line : [line[0], line[1], line[2], line[5], line[7], line[9], line[12]]).map(([a, b]) => [s + a * half, y + b * 0.95])
  board(ctx.paint, wall, points, 0, 0.17, colour, { near })
  if (!near) return
  motif(ctx.paint, wall, pattern, s, y + 0.3, 0.17, 0.185, pale)
  for (const k of [-1, 1]) motif(ctx.paint, wall, STAR, s + k * half * 0.6, y + 0.17, 0.09, 0.185, pale)
  // Snow lies on the curved edge.
  for (let i = 2; i < points.length - 1; i++) {
    const [p, q] = [points[i], points[i + 1]]
    ctx.snow.poly([wall.at(p[0], p[1] + 0.02, 0), wall.at(q[0], q[1] + 0.02, 0), wall.at(q[0], q[1] + 0.02, 0.26), wall.at(p[0], p[1] + 0.02, 0.26)], [0, 1, 0], SNOW)
    ctx.snow.poly([wall.at(p[0], p[1] - 0.07, 0.24), wall.at(q[0], q[1] - 0.07, 0.24), wall.at(q[0], q[1] + 0.03, 0.26), wall.at(p[0], p[1] + 0.03, 0.26)], wallNormal(wall), SNOW)
  }
}

/** A box below a window with fir twigs, red berries and snow. */
export function firBox(ctx, wall, o, { colour }, random) {
  const [s0, s1, y] = [o.s0 - 0.12, o.s1 + 0.12, o.y0 - 0.1]
  ctx.paint.box(wall, s0, s1, y - 0.3, y, 0.06, 0.42, colour)
  for (let s = s0 + 0.08; s < s1; s += 0.21) {
    ctx.fabric.add(tuft, at(wall.at(s, y + 0.03, 0.27 + random.range(-0.05, 0.1)), 0.14, 0.14), random.pick(FIR))
    if (random() < 0.5) ctx.fabric.add(berry, at(wall.at(s + 0.05, y + 0.08, 0.38), 0.045), RED)
  }
  ctx.snow.add(ball, at(wall.at((s0 + s1) / 2, y + 0.1, 0.22), (s1 - s0) * 0.3, 0.09, (s1 - s0) * 0.3 > 0.3 ? 0.16 : 0.12), SNOW)
}

/** The bridge of seven candles that people put into their windows in December. */
export function candles(ctx, wall, o) {
  const [s, step] = [(o.s0 + o.s1) / 2, Math.min(0.13, (o.s1 - o.s0) / 9)]
  for (let k = -3; k <= 3; k++) ctx.bulbs.add(...wall.at(s + k * step, o.y0 + 0.5 - Math.abs(k) * 0.075, 0.03), [7, 3.6, 1.2], 0.045, 0.15)
}

/** A curled painted bracket below the eaves. `y` is its top. */
export function bracket(ctx, wall, s, y, reach, colour, near) {
  const line = [[0.04, 0], [1, 0], [1, 0.16], [0.86, 0.26], [0.66, 0.26], [0.56, 0.42], [0.4, 0.55], [0.32, 0.8], [0.2, 0.98], [0.22, 1.14], [0.04, 1.2]].map(([d, h]) => [d * reach, y - h * reach * 0.95])
  const points = near ? line : [line[0], line[1], line[2], line[6], line[10]]
  const wide = 0.15
  for (const side of [-1, 1]) for (let i = 1; i < points.length - 1; i++) {
    const p = ([d, h]) => wall.at(s + side * wide, h, d)
    ctx.paint.poly([p(points[0]), p(points[i]), p(points[i + 1])], [wall.r[0] * side, 0, wall.r[1] * side], colour)
  }
  for (let i = 1; i < points.length - 1; i++) {
    const [[d0, h0], [d1, h1]] = [points[i], points[i + 1]]
    ctx.paint.poly([wall.at(s - wide, h0, d0), wall.at(s + wide, h0, d0), wall.at(s + wide, h1, d1), wall.at(s - wide, h1, d1)], [wall.n[0] * (h0 - h1), d1 - d0, wall.n[1] * (h0 - h1)], dim(colour, 1.25))
  }
}

/** A thick rope of fir with lamps between two points. */
export function garland(ctx, a, b, sag, random, near, { lamps = [6.5, 3.4, 1.1], thick = 0.13 } = {}) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
  const line = Array.from({ length: 9 }, (_, i) => p(i / 8))
  ctx.bulbs.line(line.map(([x, y, z]) => [x, y - thick * 0.9, z]), 0.3, lamps, 0.055, 0.25)
  const parts = near ? Math.max(3, Math.round(length / 0.5)) : 2
  const sides = near ? 4 : 3
  const turn = Math.atan2(b[0] - a[0], b[2] - a[2])
  for (let i = 0; i < parts; i++) {
    const [q, o] = [p(i / parts), p((i + 1) / parts)]
    const piece = new THREE.CylinderGeometry(thick * 0.45, thick * random.range(0.95, 1.35), Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) * 1.25, sides, 1, true).rotateX(Math.PI / 2)
    const tilt = Math.atan2(q[1] - o[1], length / parts)
    ctx.fabric.add(piece, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, turn, 0, 'YXZ')).setPosition(...[0, 1, 2].map((k) => (q[k] + o[k]) / 2)), random.pick(FIR))
  }
}

/** A red bow with two ends. */
export function bow(ctx, wall, s, y, d, size) {
  const side = (k) => [[0, 0.1], [k * 0.9, 0.55], [k * 1.05, 0], [k * 0.9, -0.35], [0, -0.1]]
  for (const k of [-1, 1]) {
    ctx.fabric.poly(side(k).map(([a, b]) => wall.at(s + a * size, y + b * size, d + Math.abs(a) * size * 0.35)), wallNormal(wall), RED)
    ctx.fabric.poly([[0, 0], [k * 0.28, 0], [k * 0.75, -1.5], [k * 0.45, -1.35], [k * 0.3, -1.55]].map(([a, b]) => wall.at(s + a * size, y + b * size, d + 0.02)), wallNormal(wall), dim(RED, 0.8))
  }
  ctx.fabric.add(ball, at(wall.at(s, y, d + size * 0.1), size * 0.2), dim(RED, 1.3))
}

const [GLASS, CAP, CAP_SNOW, FOOT] = [
  lathe([[0.1, 0], [0.24, 0.1], [0.3, 0.42], [0.27, 0.6]], 6), lathe([[0.4, 0.58], [0.34, 0.68], [0.16, 0.84], [0.07, 0.9], [0.06, 1.02], [0, 1.04]], 6),
  lathe([[0.43, 0.6], [0.41, 0.72], [0.2, 0.93], [0, 1.08]], 8), lathe([[0, -0.18], [0.05, -0.12], [0.03, -0.05], [0.13, 0.02]], 6),
]
const FAR_GLASS = new THREE.CylinderGeometry(0.28, 0.16, 0.6, 4).translate(0, 0.3, 0)

/** A big lantern on a curled iron arm. `y` is the lowest point of its glass. */
export function wallLantern(ctx, wall, s, y, { near, random, power = 12 }) {
  const reach = 0.95
  const spot = wall.at(s, y, reach)
  ctx.field.add(...wall.at(s, y + 0.2, reach), '#ff9440', power, 8)
  if (!near) return void ctx.glow.add(FAR_GLASS, at(spot), [5.6, 2.9, 1])
  ctx.glow.add(GLASS, at(spot), [5.6, 2.9, 1])
  for (const part of [CAP, FOOT]) ctx.metal.add(part, at(spot), IRON)
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; const p = (r, h) => [spot[0] + Math.cos(a) * r, spot[1] + h, spot[2] + Math.sin(a) * r]; rod(ctx.metal, p(0.25, 0.1), p(0.31, 0.6), 0.02, IRON) }
  ctx.snow.add(CAP_SNOW, at(spot), SNOW)
  for (let k = 0; k < 7; k++) { const a = k * 0.9; icicle(ctx.snow, [spot[0] + Math.cos(a) * 0.38, y + 0.6, spot[2] + Math.sin(a) * 0.38], 0.12 + random() * 0.4, 0.028, 5) }
  arm(ctx, wall, s, y + 1.12, reach)
}

/** Iron with a curl, on which lanterns and signs hang. */
export function arm(ctx, wall, s, y, reach) {
  beam(ctx.metal, wall.at(s, y, 0), wall.at(s, y, reach + 0.12), 0.028, IRON)
  const curl = Array.from({ length: 12 }, (_, k) => { const a = -1.5 + k * 0.55; const r = 0.34 * (1 - k / 15); return wall.at(s, y - 0.36 + Math.sin(a) * r, 0.36 + Math.cos(a) * r) })
  for (let k = 1; k < curl.length; k++) rod(ctx.metal, curl[k - 1], curl[k], 0.022, IRON)
  ctx.metal.box(wall, s - 0.05, s + 0.05, y - 0.8, y + 0.2, 0, 0.05, IRON)
  ctx.snow.box(wall, s - 0.04, s + 0.04, y + 0.03, y + 0.07, 0.05, reach, SNOW)
}

/** The outlines of guild signs, in units of half a sign. */
const SIGNS = {
  mitten: [[-0.5, -1], [0.45, -1], [0.45, -0.7], [0.55, -0.25], [0.95, 0.05], [0.85, 0.35], [0.5, 0.2], [0.45, 0.65], [0.15, 1], [-0.25, 0.95], [-0.55, 0.6], [-0.6, 0]],
  cup: [[-0.6, -0.8], [0.5, -0.8], [0.6, -0.35], [0.95, -0.3], [1.05, 0.2], [0.7, 0.4], [0.72, 0.7], [-0.75, 0.7], [-0.72, 0]],
  boot: [[-0.7, -0.9], [0.85, -0.9], [0.95, -0.55], [0.6, -0.25], [0.15, -0.1], [0.15, 0.95], [-0.6, 0.95], [-0.55, 0]],
  fish: [[-1, 0], [-0.4, 0.45], [0.3, 0.35], [0.65, 0.1], [1, 0.45], [0.9, 0], [1, -0.45], [0.65, -0.1], [0.3, -0.35], [-0.4, -0.45]],
  star: STAR,
  heart: HEART,
}
export const SIGN_KINDS = Object.keys(SIGNS)

/** A painted sign that hangs across the street like those of the old guilds. */
export function guildSign(ctx, wall, s, y, kind, { colour, pale }) {
  const [reach, half] = [1.05, 0.52]
  arm(ctx, wall, s, y + 0.75, reach + 0.1)
  // The sign stands at a right angle to the wall.
  const across = { r: wall.n, n: wall.r, at: (a, h, d) => wall.at(s + d, h, 0.42 + half + a) }
  for (const k of [-0.3, 0.3]) rod(ctx.metal, across.at(k, y + 0.75, 0), across.at(k, y + 0.45, 0), 0.012, IRON)
  const disc = Array.from({ length: 14 }, (_, i) => [Math.cos((i / 7) * Math.PI) * half, y + Math.sin((i / 7) * Math.PI) * half])
  for (const face of [across, { ...across, n: across.n.map((c) => -c), at: (a, h, d) => across.at(a, h, -d) }]) {
    board(ctx.metal, face, disc.map(([a, h]) => [a * 1.1, y + (h - y) * 1.1]), 0, 0.03, GOLD)
    board(ctx.paint, face, disc, 0.03, 0.045, colour, { near: false })
    board(ctx.metal, face, SIGNS[kind].map(([a, h]) => [a * half * 0.68, y + h * half * 0.68]), 0.045, 0.07, pale)
  }
  ctx.snow.box(across, -0.36, 0.36, y + half * 1.02, y + half * 1.1, -0.06, 0.06, SNOW)
}

/** A small balcony of carved boards below a window. */
export function balcony(ctx, wall, o, { colour, pale, pattern, timber }, near) {
  const [s0, s1, y, out] = [o.s0 - 0.55, o.s1 + 0.55, o.y0 - 0.12, 0.85]
  for (const s of [s0 + 0.15, s1 - 0.15]) bracket(ctx, wall, s, y - 0.12, 0.75, timber, near)
  ctx.wood.box(wall, s0, s1, y - 0.12, y, 0, out, timber)
  ctx.snow.box(wall, s0 - 0.03, s1 + 0.03, y, y + 0.05, out - 0.2, out + 0.05, SNOW)
  const boards = Math.max(4, Math.round((s1 - s0) / (near ? 0.24 : 0.8)))
  for (let k = 0; k < boards; k++) {
    const [a, b] = [k, k + 1].map((i) => s0 + ((s1 - s0) * i) / boards)
    ctx.paint.box(wall, a + 0.02, b - 0.02, y, y + 0.72, out - 0.07, out - 0.02, dim(colour, k % 2 ? 1.15 : 0.9), { back: true })
    if (near && k % 2) motif(ctx.paint, wall, pattern, (a + b) / 2, y + 0.4, 0.085, out - 0.012, pale)
  }
  if (near) for (const s of [s0, s1 - 0.06]) for (let k = 0; k < 3; k++) ctx.paint.box(wall, s, s + 0.06, y, y + 0.72, k * 0.27 + 0.03, k * 0.27 + 0.25, colour)
  for (const [a, b, d0, d1] of [[s0 - 0.04, s1 + 0.04, out - 0.12, out + 0.04], [s0 - 0.04, s0 + 0.1, 0, out], [s1 - 0.1, s1 + 0.04, 0, out]]) {
    ctx.wood.box(wall, a, b, y + 0.72, y + 0.81, d0, d1, timber)
    ctx.snow.box(wall, a, b, y + 0.81, y + 0.86, d0, d1, SNOW)
  }
}

/** Large uneven stones at a corner, from the ground to the eaves. `side` is 1 when the wall goes on in the direction of `s`. */
export function cornerStones(ctx, wall, s, side, y0, y1, random, near) {
  const [stones, step] = [['#8f8698', '#a59aa6', '#7d768e', '#9a8a90'].map(rgb), near ? 0.62 : 1.9]
  for (let y = y0, k = 0; y < y1 - 0.2; y += step, k++) {
    const wide = near ? (k % 2 ? 0.5 : 0.85) + random.range(-0.07, 0.07) : 0.68
    const [a, b] = [s - side * 0.12, s + side * wide].sort((p, q) => p - q)
    ctx.plaster.box(wall, a, b, y + 0.02, Math.min(y1, y + step - 0.02), -0.05, 0.11 + random() * 0.07, random.pick(stones))
    if (near && random() < 0.4) ctx.snow.box(wall, a + 0.04, b - 0.04, y + step - 0.03, y + step + 0.02, 0, 0.16, SNOW)
  }
}
