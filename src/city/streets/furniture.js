import * as THREE from 'three'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { smallSpruce } from '../../geo/spruce.js'
import { extruded, pillow, section } from '../bench.js'
import { lettering } from '../../landmarks/parts/lettering.js'
import { rng } from '../../random.js'
import { beam, rod } from '../../square/propFrame.js'

// Larger things of the streets in the centre, as photos of December 2026 show them.
const SNOW = rgb('#c9d2e0')
const DARK_WOOD = rgb('#241c19')
const BLACK = rgb('#191a1c')
const STEEL = rgb('#9a9fa3')
const WHITE = rgb('#dfe2e4')
const STONE = rgb('#8b8882')
const CONCRETE = rgb('#9a9488')
const LAMP_GREY = rgb('#6f767b')
const WARM = [2.1, 1.45, 0.75]

const move = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z)
const lathe = (points, segments) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments)
const ring = (frame, s0, s1, d0, d1) => ({ ring: [[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map(([s, d]) => { const [x, , z] = frame.at(s, 0, d); return [x, z] }) })
/** An obstacle that ends some metres above the ground, so that it is not in the way on a bridge. */
const block = (ctx, frame, y, ...sides) => ctx.colliders.push({ ...ring(frame, ...sides), y1: y + 4 })

const STONE_BIN = lathe([[0.2, 0], [0.22, 0.6], [0.17, 0.62], [0.16, 0.5], [0, 0.5]], 14)
const POT = lathe([[0.14, 0], [0.2, 0.36], [0.22, 0.4], [0.18, 0.4], [0, 0.34]], 12)
const HEATHER = new THREE.IcosahedronGeometry(0.24, 1).scale(1, 0.7, 1)
const TABLE = new THREE.CylinderGeometry(0.34, 0.34, 0.03, 14)
const TWO_ARMS = new THREE.CylinderGeometry(0.05, 0.09, 7.6, 8, 1, true).translate(0, 3.8, 0)
const FAR_ARMS = new THREE.CylinderGeometry(0.05, 0.09, 7.6, 4, 1, true).translate(0, 3.8, 0)
const HOOD = lathe([[0.03, 0.26], [0.2, 0.16], [0.25, 0]], 10)
const HEAP = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2)

/** Two flat lattices of rods that cross in the upright axis. Places are shares of half the size. */
const RHOMBUS = [[1, 0], [0, 1]].flatMap(([a, b]) => [
  [-1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0],
  [-0.5, 0.5, 0.5, -0.5], [-0.5, -0.5, 0.5, 0.5], [-0.5, 0.5, 0.5, 0.5], [-1, 0, 1, 0], [-0.5, -0.5, 0.5, -0.5],
].map(([s0, y0, s1, y1]) => [[s0 * a, y0, s0 * b], [s1 * a, y1, s1 * b]]))

function chair(ctx, frame, s, d, turn, colour) {
  const [x, y, z] = frame.at(s, 0, d)
  const [c, k] = [Math.cos(turn), Math.sin(turn)]
  const own = wallFrame([x, z], [frame.r[0] * c + frame.n[0] * k, frame.r[1] * c + frame.n[1] * k], [frame.n[0] * c - frame.r[0] * k, frame.n[1] * c - frame.r[1] * k], y)
  for (const a of [-0.23, 0.23]) {
    for (const b of [-0.22, 0.2]) ctx.metal.box(own, a - 0.02, a + 0.02, 0, b < 0 ? 0.88 : 0.62, b - 0.02, b + 0.02, colour, { back: true })
    ctx.metal.box(own, a - 0.03, a + 0.03, 0.62, 0.65, -0.22, 0.24, colour, { back: true })
  }
  ctx.metal.box(own, -0.23, 0.23, 0.42, 0.46, -0.22, 0.22, colour, { back: true })
  lies(ctx, own, -0.21, 0.21, 0.46, -0.2, 0.2, 0.04)
  for (const h of [0.56, 0.68, 0.8]) ctx.metal.box(own, -0.23, 0.23, h, h + 0.07, -0.235, -0.205, colour, { back: true })
}

/** Brown steel, and beams that the weather made black. */
const RUST = rgb('#573c31')
const BEAMS = ['#4a403a', '#574b43', '#3f3631'].map(rgb)
const SLATE = rgb('#1c1f1e')
const BOARD_FRAME = rgb('#6b4a30')
const CHALK = ['#dcdcd4', '#d9b45a', '#a9c7bd'].map(rgb)

/** Wall of a board that leans or stands: its front is at `d`, and `side` -1 is the back. */
const boardWall = (frame, side) => ({ r: frame.r.map((v) => v * side), n: frame.n.map((v) => v * side), at: (s, y, d) => frame.at(s * side, y, d * side) })

/** Rows of small writing that nobody can read: words of different lengths. */
function writing(builder, wall, [s0, s1], [low, high], d, colour, random, step = 0.034) {
  for (let y = high; y > low; y -= step) {
    const end = y - step > low ? s1 : s0 + (s1 - s0) * random.range(0.3, 0.7)
    for (let s = s0; s < end - 0.02;) {
      const w = Math.min(random.range(0.025, 0.085), end - s)
      builder.poly([[s, y], [s + w, y], [s + w, y + step * 0.36], [s, y + step * 0.36]].map(([a, h]) => wall.at(a, h, d)), [wall.n[0], 0, wall.n[1]], colour)
      s += w + 0.014
    }
  }
}

/**
 * A low box of brown steel plates around a tree, and two flat seats of thick black beams that stand out over its edges.
 * One seat covers the front, and the other the right side.
 */
function planter(ctx, frame, a, b, random) {
  const PLATE = 0.012
  for (const [s0, s1, d0, d1] of [[-a, a, b - PLATE, b], [-a, a, -b, -b + PLATE], [-a, -a + PLATE, -b, b], [a - PLATE, a, -b, b]]) ctx.metal.box(frame, s0, s1, 0, 0.3, d0, d1, RUST, { back: true })
  // The upper edge of the plates is bent inwards.
  for (const [s0, s1, d0, d1] of [[-a, a, b - 0.05, b], [-a, a, -b, -b + 0.05], [-a, -a + 0.05, -b, b], [a - 0.05, a, -b, b]]) ctx.metal.box(frame, s0, s1, 0.29, 0.302, d0, d1, RUST, { back: true })
  // Seams between the plates.
  for (const s of [-a / 3, a / 3]) for (const d of [-b - 0.003, b - 0.001]) ctx.metal.box(frame, s - 0.006, s + 0.006, 0, 0.29, d, d + 0.004, BLACK, { back: true })
  const turned = { at: (s, y, d) => frame.at(d, y, s) }
  // Four beams of 14 cm make a seat of 0.6 m. `from` and `to` are its ends, and `edge` is its outer side.
  const seat = (own, from, to, edge) => {
    for (let i = 0; i < 4; i++) {
      const d = edge - 0.14 - i * 0.152
      const ends = [from + random.range(0, 0.02), to - random.range(0, 0.02)]
      extruded(ctx.metal, own, ...ends, section([d, 0.4], [d + 0.134, 0.4 + random.range(-0.006, 0.006)], 0.12, 0.12, 0.018), BEAMS[i % BEAMS.length])
      // Snow stays on each beam and falls through the gaps. People brushed it off at one end.
      const bare = from + (to - from) * random.range(0.5, 0.72)
      pillow(ctx.snow, own, [from + random.range(0.03, 0.12), bare], [d + 0.012, d + 0.124], 0.457, 0.035, [8, 3])
      if (i % 2) pillow(ctx.snow, own, [bare + random.range(0.15, 0.3), to - random.range(0.04, 0.2)], [d + 0.02, d + 0.11], 0.457, 0.02, [6, 2])
    }
    // Steel feet carry the beams on the box.
    for (const s of [from + 0.35, (from + to) / 2, to - 0.35]) extruded(ctx.metal, own, s - 0.03, s + 0.03, [[edge - 0.58, 0.28], [edge - 0.14, 0.28], [edge - 0.14, 0.345], [edge - 0.58, 0.345]], BLACK)
  }
  seat(frame, -a - 0.1, a + 0.1, b + 0.13)
  seat(turned, -b, b - 0.5, a + 0.1)
  pillow(ctx.snow, frame, [-a + 0.03, a - 0.5], [-b + 0.03, b - 0.46], 0.17, 0.08)
  pillow(ctx.snow, frame, [-a, a - 0.55], [-b, -b + 0.06], 0.3, 0.035)
  pillow(ctx.snow, turned, [-b + 0.05, b - 0.5], [-a, -a + 0.06], 0.3, 0.035)
}

/** A black poster with a picture of a street in the evening, a title and small writing. */
function poster(ctx, frame, side, colour) {
  const wall = boardWall(frame, side)
  const random = rng(side + 7)
  const n = [wall.n[0], 0, wall.n[1]]
  const flat = (points, d, tone) => ctx.fabric.poly(points.map(([s, y]) => wall.at(s, y, d)), n, tone)
  const tint = rgb(colour)
  const shade = (k) => tint.map((v) => v * k)
  const box = (s0, s1, y0, y1) => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]
  for (let i = 0; i < 6; i++) flat(box(-0.42, 0.42, 1.08 + i * 0.12, 1.2 + i * 0.12), 0.053, shade(0.85 - i * 0.11))
  for (let s = -0.42; s < 0.41;) {
    const [w, high] = [Math.min(random.range(0.1, 0.2), 0.42 - s), random.range(0.2, 0.42)]
    flat([[s, 1.08], [s + w, 1.08], [s + w, 1.08 + high], [s + w / 2, 1.14 + high], [s, 1.08 + high]], 0.0545, shade(random.range(0.08, 0.2)))
    for (let y = 1.13; y < 1.02 + high; y += 0.075) for (let a = s + 0.02; a < s + w - 0.025; a += 0.036) if (random() < 0.5) flat(box(a, a + 0.016, y, y + 0.032), 0.056, tint)
    s += w
  }
  lettering(ctx.fabric, wall, 'NÄITUS', { s: 0, y: 1.92, height: 0.13, width: 0.7, d: 0.053, depth: 0.001, colour: tint, sides: false })
  lettering(ctx.fabric, wall, 'EXHIBITION', { s: 0, y: 0.93, height: 0.06, width: 0.5, d: 0.053, depth: 0.001, colour: WHITE, sides: false })
  writing(ctx.fabric, wall, [-0.42, -0.03], [0.4, 0.84], 0.054, shade(0.8), random)
  writing(ctx.fabric, wall, [0.03, 0.42], [0.4, 0.84], 0.054, rgb('#a9adb0'), random)
}

/** Colour of the sign, and the words in Estonian and in English. The photo is too small to read them, and they are a guess. */
const WASTE = [['#d8b92c', 'SEGAOLME', 'MIXED WASTE'], ['#d8b92c', 'PAKEND', 'PACKAGING'], ['#4fb6a0', 'TAARA', 'DEPOSIT']]

/** One of three dark bins in a row. A slanted pale rail goes over its opening, and a round sign tells the kind of waste. */
function sortingBin(ctx, frame, s, body, [hex, name, english]) {
  const [w, d] = [0.245, 0.3]
  const n = [frame.n[0], 0, frame.n[1]]
  ctx.metal.box(frame, s - w, s + w, 0.06, 1.05, -d, d - 0.02, body, { back: true })
  const front = (points, out, colour, builder = ctx.metal) => builder.poly(points.map(([a, y]) => frame.at(s + a, y, d + out)), n, colour)
  const circle = (r, y) => Array.from({ length: 20 }, (_, k) => [Math.cos((k / 10) * Math.PI) * r, y + Math.sin((k / 10) * Math.PI) * r])
  // The door is below the rail, and the opening above it is dark. A viewer sees `s` from right to left.
  const [low, high] = [0.8, 0.98]
  const [left, right] = frame.r[0] * frame.n[1] - frame.r[1] * frame.n[0] > 0 ? [-w, w] : [w, -w]
  front([[left, 0.07], [right, 0.07], [right, high], [left, low]], 0, body)
  front([[left, low + 0.012], [right, high + 0.012], [right, 1.05], [left, 1.05]], -0.019, rgb('#050607'))
  front([[left, low], [right * 0.93, high - 0.005], [right * 0.93, high + 0.017], [left, low + 0.022]], 0.012, rgb('#b9bcb8'), ctx.paint)
  front(circle(0.062, 0.745), 0.002, rgb('#cfd2cc'), ctx.paint)
  front(circle(0.052, 0.745), 0.003, rgb(hex), ctx.paint)
  // Three arrows in a ring.
  for (let k = 0; k < 3; k++) {
    const at = (a, r) => [Math.cos((k * 2 * Math.PI) / 3 + a) * r, 0.745 + Math.sin((k * 2 * Math.PI) / 3 + a) * r]
    front([at(0, 0.023), at(0.65, 0.023), at(1.3, 0.023), at(1.3, 0.032), at(0.65, 0.032), at(0, 0.032)].slice(0, 6), 0.004, body, ctx.paint)
    front([at(1.25, 0.015), at(1.8, 0.028), at(1.25, 0.04)], 0.004, body, ctx.paint)
  }
  const line = (text, y, height, width) => lettering(ctx.paint, frame, text, { s, y, height, width, d: d + 0.002, depth: 0.001, colour: WHITE, sides: false })
  line(name, 0.61, 0.036, 0.26)
  line(english, 0.555, 0.024, 0.24)
  // A slit between two bins, and the lock.
  ctx.metal.box(frame, s - w - 0.005, s - w, 0.07, 1.04, d - 0.03, d + 0.002, BLACK)
  front(circle(0.011, 0.7).map(([a, y]) => [a + left * 0.8, y]), 0.003, STEEL)
}

/** Snow on a flat top. */
const lies = (ctx, frame, s0, s1, y, d0, d1, high = 0.05) => ctx.snow.box(frame, s0, s1, y, y + high, d0, d1, SNOW, { back: true })

/** Text that lies on the ground, read by a person who looks to the opposite of `facing`. */
function onGround(ctx, frame, text, width, height, d, colour) {
  const flat = { r: frame.r, n: frame.n, at: (s, up, out) => frame.at(s, out, d - up) }
  const face = { poly: (points, _, c) => ctx.metal.poly(points, [0, 1, 0], c) }
  lettering(face, flat, text, { s: 0, y: 0, height, width, weight: 0.16, d: 0.03, depth: 0.012, colour, sides: false })
}

export const FURNITURE = {
  /** A low box of dark planks around a tree, with a bench on three sides. */
  treeBox: { own: true, r: 1.7, build: (ctx, { y, frame, near }, { size = 3 }) => {
    const [a, b] = [size / 2, size * 0.42]
    if (near) {
      planter(ctx, frame, a, b, rng(Math.round(y * 100) + 3))
    } else {
      ctx.snow.box(frame, -a, a, 0, 0.3, -b, b, SNOW)
    }
    block(ctx, frame, y, -a - 0.1, a + 0.1, -b, b + 0.13)
  } },
  /** Old snow that a tractor left. `size` is its length. */
  snowHeap: { own: true, r: ({ size = 5 }) => size * 0.4, build: (ctx, { x, y, z, frame }, { size = 5 }) => {
    const turn = new THREE.Matrix4().makeRotationY(Math.atan2(-frame.r[1], frame.r[0]))
    for (const [s, d, l, w, h] of [[0, 0, 0.5, 0.24, 0.75], [-0.18, 0.05, 0.3, 0.25, 0.5], [0.2, -0.04, 0.28, 0.2, 0.62]]) {
      const [px, , pz] = frame.at(s * size, 0, d * size)
      ctx.snow.add(HEAP, move(px, y - 0.05, pz).multiply(turn).scale(new THREE.Vector3(l * size, h, w * size)), rgb('#b9c0ca'))
    }
    ctx.colliders.push({ x, z, r: size * 0.26, y1: y + 2 }, ...[-1, 1].map((k) => { const [cx, , cz] = frame.at(k * size * 0.27, 0, 0); return { x: cx, z: cz, r: size * 0.18, y1: y + 2 } }))
  } },
  /** A cube of white tubes with black posters in it, from an exhibition in the street. */
  exhibitionFrame: { own: true, r: 1.3, build: (ctx, { y, frame, near }, { colour = '#d9b84a' }) => {
    const [a, h] = [1.05, 2.45]
    const tube = (s0, s1, y0, y1, d0, d1) => ctx.metal.box(frame, s0 - 0.03, s1 + 0.03, y0 - 0.03, y1 + 0.03, d0 - 0.03, d1 + 0.03, WHITE, { back: true })
    for (const s of [-a, a]) for (const d of [-a, a]) tube(s, s, 0.03, h, d, d)
    for (const up of near ? [0.05, h] : [h]) for (const k of [-a, a]) {
      tube(-a, a, up, up, k, k)
      tube(k, k, up, up, -a, a)
    }
    for (const k of [-a, a]) {
      lies(ctx, frame, -a, a, h + 0.03, k - 0.03, k + 0.03, 0.04)
      lies(ctx, frame, k - 0.03, k + 0.03, h + 0.03, -a, a, 0.04)
    }
    lies(ctx, frame, -0.5, 0.5, 2.2, -0.05, 0.05, 0.03)
    for (const side of [1, -1]) {
      ctx.fabric.box(frame, -0.5, 0.5, 0.25, 2.2, side * 0.02, side * 0.05, BLACK, { back: true })
      if (near) poster(ctx, frame, side, colour)
    }
    block(ctx, frame, y, -a, a, -a, a)
  } },
  /** A rhombus of lit rods that hangs on a wire over the street. `y` is the height of its middle, and `size` its height. */
  hungRhombus: { r: 0, build: (ctx, { frame, near }, { y: high = 7, size = 2.6 }) => {
    for (const [p, q] of RHOMBUS) {
      const [a, b] = [p, q].map(([s, up, d]) => frame.at(s * size * 0.36, high + up * size * 0.5, d * size * 0.36))
      rod(ctx.glow, a, b, near ? 0.018 : 0.04, WARM)
    }
    if (near) for (const s of [-1, 1]) rod(ctx.metal, frame.at(0, high + size * 0.5, 0), frame.at(s * 7.5, high + size * 0.5 + 1.2, 0), 0.008, BLACK)
  } },
  /** Iron letters in a strip of the pavement. The strip starts at `at`, and `facing` is the direction of its reader. */
  groundText: { r: 0, build: (ctx, { frame, near }, { text, size = 5 }) => {
    if (!near) return
    const { at, r, n } = frame
    ctx.metal.poly([at(-size / 2, 0.028, -0.32), at(size / 2, 0.028, -0.32), at(size / 2, 0.028, 0.32), at(-size / 2, 0.028, 0.32)], [0, 1, 0], rgb('#4c4a47'))
    onGround(ctx, { at, r, n }, text, size * 0.95, 0.44, 0.22, rgb('#86807a'))
  } },
  /** Letters of steel tubes that hold bicycles. */
  letterRack: { own: true, r: ({ text }) => text.length * 0.42, build: (ctx, { y, frame, near }, { text }) => {
    const form = { s: 0, height: 0.95, width: text.length * 0.8, weight: 0.08, back: true }
    if (near) {
      lettering(ctx.metal, frame, text, { ...form, y: 0, d: -0.05, depth: 0.1, colour: STEEL })
      // The same letters a little higher and thinner show only above the steel, where snow can lie.
      lettering(ctx.snow, frame, text, { ...form, y: 0.03, d: -0.045, depth: 0.09, colour: SNOW })
    }
    block(ctx, frame, y, -text.length * 0.4, text.length * 0.4, -0.2, 0.2)
  } },
  /** A low screen around a terrace. With `colours`, it has their upright bands and an oval sign. */
  terraceScreen: { own: true, r: 0.9, build: (ctx, { y, frame, near }, { colours = ['#17181a'] }) => {
    const w = 1.7 / colours.length
    colours.forEach((hex, i) => ctx.fabric.box(frame, i * w - 0.85, (i + 1) * w - 0.85, 0.1, 0.92, -0.02, 0.02, rgb(hex), { back: true }))
    lies(ctx, frame, -0.87, 0.87, 0.92, -0.03, 0.03, 0.035)
    if (near) {
      for (const s of [-0.87, 0.87]) ctx.metal.box(frame, s - 0.02, s + 0.02, 0, 1, -0.02, 0.02, BLACK, { back: true })
      if (colours.length > 1) for (const side of [1, -1]) ctx.fabric.poly(Array.from({ length: 16 }, (_, i) => frame.at(Math.cos((i / 8) * Math.PI) * 0.4, 0.5 + Math.sin((i / 8) * Math.PI) * 0.27, side * 0.026)), [frame.n[0] * side, 0, frame.n[1] * side], rgb('#1b211d'))
    }
    block(ctx, frame, y, -0.87, 0.87, -0.08, 0.08)
  } },
  /** A round table of a terrace with chairs. */
  terraceTable: { r: 0.95, build: (ctx, { x, y, z, frame, near }, { count = 2, colour = '#b99b6b' }) => {
    if (!near) return
    ctx.metal.add(TABLE, move(x, y + 0.73, z), rgb('#8a8580'))
    ctx.snow.add(TABLE, move(x, y + 0.755, z).scale(new THREE.Vector3(0.93, 1.2, 0.93)), SNOW)
    ctx.metal.box(frame, -0.03, 0.03, 0, 0.72, -0.03, 0.03, BLACK, { back: true })
    ctx.metal.box(frame, -0.2, 0.2, 0, 0.03, -0.2, 0.2, BLACK, { back: true })
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.4
      chair(ctx, frame, Math.sin(angle) * 0.68, Math.cos(angle) * 0.68, angle, rgb(colour))
    }
  } },
  /** A folding board with chalk on it. */
  chalkBoard: { r: 0.35, build: (ctx, { frame, near }) => {
    if (!near) return
    // Two boards lean against each other. Each has a frame of wood and a menu in chalk.
    for (const side of [1, -1]) {
      const own = boardWall(frame, side)
      const wall = { ...own, at: (s, h, d) => own.at(s, h * 0.985, 0.2 - h * 0.165 + d) }
      const part = (builder, s0, s1, y0, y1, d0, d1, colour) => builder.box(wall, s0, s1, y0, y1, d0, d1, colour, { back: true })
      part(ctx.fabric, -0.3, 0.3, 0.17, 1.03, -0.008, 0.008, SLATE)
      for (const s of [-0.325, 0.325]) part(ctx.metal, s - 0.025, s + 0.025, 0, 1.08, -0.014, 0.014, BOARD_FRAME)
      for (const h of [0.145, 1.055]) part(ctx.metal, -0.3, 0.3, h - 0.025, h + 0.025, -0.014, 0.014, BOARD_FRAME)
      const line = (text, h, height, width, colour, s = 0) => lettering(ctx.fabric, wall, text, { s, y: h, height, width, weight: 0.12, lean: 0.12, d: 0.009, depth: 0.001, colour, sides: false })
      line('TÄNA', 0.87, 0.1, 0.32, CHALK[0])
      ctx.fabric.poly([[-0.2, 0.835], [0.2, 0.842], [0.2, 0.848], [-0.2, 0.841]].map(([s, h]) => wall.at(s, h, 0.01)), [own.n[0], 0, own.n[1]], CHALK[1])
      for (const [i, [name, price, wide]] of [['HERNESUPP', '5', 0.3], ['VERIVORST', '9', 0.29], ['PIPARKOOK', '3', 0.3], ['KAKAO', '4', 0.18]].entries()) {
        const h = 0.71 - i * 0.115
        line(name, h, 0.052, wide, CHALK[i % 2 ? 2 : 0], -0.25 + wide / 2)
        line(price, h, 0.052, 0.032, CHALK[1], 0.23)
      }
      line('KOHV', 0.21, 0.07, 0.24, CHALK[1])
    }
    lies(ctx, frame, -0.35, 0.35, 1.06, -0.04, 0.04, 0.03)
  } },
  stoneBin: { r: 0.25, build: (ctx, { x, y, z, near }) => {
    if (near) ctx.plaster.add(STONE_BIN, move(x, y, z), rgb('#6f6e6b'))
  } },
  /** A pot with heather, or with a small spruce of the height `size`. */
  pot: { r: 0.25, build: (ctx, { x, y, z, near }, { size }) => {
    if (!near) return
    ctx.metal.add(POT, move(x, y, z), rgb('#4a4d50'))
    if (size) smallSpruce(ctx, x, y + 0.3, z, size, rng(Math.round(x * 10)))
    else ctx.fabric.add(HEATHER, move(x, y + 0.5, z), rgb('#5a3440'))
  } },
  /** A white pot as high as a table, with a small spruce. */
  whitePot: { r: 0.55, build: (ctx, { x, y, z, near }) => {
    ctx.plaster.add(new THREE.CylinderGeometry(0.52, 0.36, 1.05, near ? 16 : 6), move(x, y + 0.5, z), rgb('#dcdcd8'))
    ctx.snow.add(new THREE.CylinderGeometry(0.42, 0.5, 0.07, near ? 16 : 6), move(x, y + 1.05, z), SNOW)
    smallSpruce(ctx, x, y + 0.95, z, 1.5, rng(Math.round(x * 10)))
  } },
  /** A concrete slope to a door, with a rail. It goes up to the left of a viewer. `size` is its length. */
  ramp: { own: true, r: ({ size = 9 }) => size / 2, build: (ctx, { y, frame, near }, { size = 9 }) => {
    const [half, flat, high, wide] = [size / 2, size / 2 - 1.8, 0.75, 0.65]
    const top = (s) => Math.min(1, Math.max(0, (half - s) / (half + flat))) * high
    const side = (d, sign) => ctx.plaster.poly([[-half, -0.5], [half, -0.5], [half, 0], [-flat, high], [-half, high]].map(([s, up]) => frame.at(s, up, d)), [frame.n[0] * sign, 0, frame.n[1] * sign], CONCRETE)
    side(wide, 1)
    for (const [a, b] of [[-half, -flat], [-flat, half]]) ctx.plaster.poly([frame.at(a, top(a), wide), frame.at(b, top(b), wide), frame.at(b, top(b), -wide), frame.at(a, top(a), -wide)], [0, 1, 0], CONCRETE)
    ctx.plaster.poly([[wide, -0.5], [-wide, -0.5], [-wide, high], [wide, high]].map(([d, up]) => frame.at(-half, up, d)), [-frame.r[0], 0, -frame.r[1]], CONCRETE)
    for (const up of near ? [0.55, 0.9] : [0.9]) for (const [a, b] of [[-half, -flat], [-flat, half - 0.3]]) rod(ctx.metal, frame.at(a, top(a) + up, wide - 0.1), frame.at(b, top(b) + up, wide - 0.1), 0.025, STEEL)
    for (let s = -half; near && s < half; s += 1.4) rod(ctx.metal, frame.at(s, top(s), wide - 0.1), frame.at(s, top(s) + 0.9, wide - 0.1), 0.022, STEEL)
    block(ctx, frame, y, -half, half, -wide, wide)
  } },
  /** The white shelters on the square before Kaubamaja: a roof of beams, a wall of slats and concrete benches. The slats are on the right of a viewer. */
  pergola: { own: true, r: 2.6, build: (ctx, { y, frame: { at, r, n }, near }) => {
    // Counted to the left of a viewer from here on.
    const frame = { r: r.map((v) => -v), n, at: (s, up, d) => at(-s, up, d) }
    const h = 2.75
    const [a, b] = [2.1, 1.2]
    const box = (...p) => ctx.paint.box(frame, ...p, WHITE, { back: true })
    ctx.plaster.box(frame, -a - 0.2, a + 0.2, 0, 0.06, -b - 0.2, b + 0.2, STONE)
    for (const s of [0.9, 1.75]) for (const d of [-b, b]) box(s - 0.08, s + 0.08, 0, h, d - 0.08, d + 0.08)
    for (const d of [-b, b]) box(-a, a, h - 0.05, h + 0.12, d - 0.05, d + 0.05)
    const beams = near ? 11 : 5
    for (let i = 0; i < beams; i++) {
      const s = -a - 0.15 + ((2 * a + 0.3) * i) / (beams - 1)
      box(s - 0.035, s + 0.035, h + 0.12, h + 0.26, -b - 0.45, b + 0.45)
    }
    for (const d of [-b - 0.25, 0, b + 0.25]) box(-a - 0.35, a + 0.35, h + 0.26, h + 0.31, d - 0.05, d + 0.05)
    ctx.snow.box(frame, -a - 0.3, a + 0.3, h + 0.31, h + 0.36, -b - 0.3, b + 0.3, SNOW, { back: true })
    const slats = near ? 13 : 5
    for (const d of [-b, b]) for (let i = 0; i < slats; i++) {
      const s = -a + (1.9 * i) / (slats - 1)
      box(s - (near ? 0.045 : 0.13), s + (near ? 0.045 : 0.13), 0.1, h, d - 0.03, d + 0.03)
    }
    for (let i = 0; i < slats; i++) box(-a - 0.02, -a + 0.03, 0.1, h, -b + (2 * b * i) / (slats - 1) - 0.045, -b + (2 * b * i) / (slats - 1) + 0.045)
    // Two concrete benches with planks, along the wall of slats and before the posts.
    for (const [s0, s1, d0, d1] of [[-a + 0.2, -a + 0.65, -b + 0.2, b - 0.2], [-1.2, 1.6, -b + 0.15, -b + 0.6]]) {
      ctx.plaster.box(frame, s0, s1, 0.06, 0.4, d0, d1, STONE)
      box(s0 - 0.03, s1 + 0.03, 0.4, 0.46, d0 - 0.03, d1 + 0.03)
    }
    ctx.plaster.box(frame, 0.7, 1.95, 0.06, 0.5, b - 0.35, b + 0.3, STONE)
    block(ctx, frame, y, -a - 0.1, -a + 0.7, -b - 0.1, b + 0.1)
    block(ctx, frame, y, -a - 0.1, a, -b - 0.1, -b + 0.65)
    block(ctx, frame, y, -a - 0.1, 0, b - 0.1, b + 0.1)
    block(ctx, frame, y, 0.7, 1.95, b - 0.35, b + 0.3)
  } },
  /** Three waste bins in one dark box, for glass, metal and paper. */
  sortingBins: { own: true, r: 0.8, build: (ctx, { y, frame, near }) => {
    const body = rgb('#1a2024')
    if (near) {
      for (let i = 0; i < 3; i++) sortingBin(ctx, frame, i * 0.5 - 0.5, body, WASTE[i])
      ctx.metal.box(frame, -0.72, 0.72, 0, 0.06, -0.27, 0.27, BLACK, { back: true })
    } else ctx.metal.box(frame, -0.75, 0.75, 0, 1.05, -0.3, 0.3, body, { back: true })
    ctx.snow.box(frame, -0.74, 0.74, 1.05, 1.1, -0.29, near ? 0.2 : 0.29, SNOW, { back: true })
    block(ctx, frame, y, -0.75, 0.75, -0.3, 0.3)
  } },
  /** The tall lamps before Kaubamaja, with a bowl at the end of two long arms. */
  twoArmLamp: { r: 0.2, build: (ctx, { x, y, z, frame, near }) => {
    ctx.metal.add(near ? TWO_ARMS : FAR_ARMS, move(x, y, z), LAMP_GREY)
    ctx.metal.box(frame, -1.75, 1.75, 7.1, 7.16, -0.03, 0.03, LAMP_GREY, { back: true })
    for (const s of [-1.75, 1.75]) {
      if (near) {
        beam(ctx.metal, frame.at(s * 0.55, 7.1, 0), frame.at(0, 6, 0), 0.02, LAMP_GREY)
        ctx.metal.add(HOOD, move(...frame.at(s, 6.85, 0)), LAMP_GREY)
      }
      ctx.glow.poly([frame.at(s - 0.18, 6.84, -0.18), frame.at(s + 0.18, 6.84, -0.18), frame.at(s + 0.18, 6.84, 0.18), frame.at(s - 0.18, 6.84, 0.18)], [0, -1, 0], [8, 6.9, 5.4])
      const [lx, ly, lz] = frame.at(s, 6.6, 0)
      ctx.field.add(lx, ly, lz, '#ffe2bd', 42, 24)
    }
  } },
  /** A triangle of lit rods beside a lamp post, as a flat Christmas tree. */
  litTriangle: { r: 0, build: (ctx, { frame }) => {
    const [half, low, high] = [1.15, 2.9, 6.3]
    const at = (q, side) => frame.at(-0.35 - half + side * half * (1 - q), low + (high - low) * q, 0)
    const lines = [[at(0, -1), at(0, 1)], [at(0, -1), at(1, 0)], [at(0, 1), at(1, 0)]]
    for (let i = 0; i < 4; i++) lines.push([at(i / 4, i % 2 ? 1 : -1), at((i + 1) / 4, i % 2 ? -1 : 1)], [at((i + 1) / 4, -1), at((i + 1) / 4, 1)])
    for (const [a, b] of lines.slice(0, -1)) rod(ctx.glow, a, b, 0.022, WARM)
  } },
  /** A black board on two posts with lines of white text that are too small to read. */
  infoBoard: { own: true, r: 0.7, build: (ctx, { y, frame, near }) => {
    for (const s of [-0.6, 0.6]) ctx.metal.box(frame, s - 0.04, s + 0.04, 0, 2.3, -0.04, 0.04, BLACK, { back: true })
    ctx.metal.box(frame, -0.6, 0.6, 1, 2.25, -0.03, 0.03, BLACK, { back: true })
    lies(ctx, frame, -0.64, 0.64, 2.3, -0.04, 0.04, 0.04)
    if (near) for (const side of [1, -1]) for (let i = 0; i < 8; i++) {
      const [s, up] = [0.15 + ((i * 5) % 4) * 0.08, 2.05 - i * 0.12]
      ctx.paint.poly([[-0.5, 0], [s, 0], [s, 0.04], [-0.5, 0.04]].map(([a, h]) => frame.at(a * side, up + h, side * 0.035)), [frame.n[0] * side, 0, frame.n[1] * side], WHITE)
    }
    block(ctx, frame, y, -0.65, 0.65, -0.08, 0.08)
  } },
  /** A round block of stone with a seat cut into it. */
  stoneSeat: { r: 0.95, build: (ctx, { x, y, z, frame, near }) => {
    const turn = new THREE.Matrix4().makeRotationY(Math.atan2(-frame.r[1], frame.r[0]))
    const half = new THREE.SphereGeometry(1, near ? 16 : 6, near ? 6 : 3, 0, Math.PI, 0, Math.PI / 2)
    ctx.plaster.add(half, move(x, y - 0.03, z).multiply(turn).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).scale(new THREE.Vector3(0.95, 0.82, 0.55)), rgb('#55534d'))
    ctx.plaster.box(frame, -0.95, 0.95, 0.3, 0.42, -0.02, 0.5, rgb('#605e57'), { back: true })
    lies(ctx, frame, -0.92, 0.92, 0.42, 0.1, 0.48)
    // Snow on the upper part of the round back.
    ctx.snow.add(half, move(x, y + 0.02, z).multiply(turn).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).scale(new THREE.Vector3(0.72, 0.82, 0.46)), SNOW)
    ctx.plaster.poly(Array.from({ length: 13 }, (_, i) => frame.at(Math.cos((i / 12) * Math.PI) * 0.95, Math.sin((i / 12) * Math.PI) * 0.8, 0)), [frame.n[0], 0, frame.n[1]], rgb('#4b4944'))
    if (!near) return
    for (const s of [-0.75, 0.75]) ctx.plaster.box(frame, s - 0.16, s + 0.16, 0, 0.3, 0, 0.45, rgb('#55534d'))
    for (let i = -2; i <= 2; i++) ctx.plaster.box(frame, i * 0.24 - 0.05, i * 0.24 + 0.05, 0.42, 0.72, 0, 0.09, rgb('#605e57'))
  } },
}
