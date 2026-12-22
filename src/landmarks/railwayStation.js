import { faceNormal } from '../city/building.js'
import { SURFACE, ROOF, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { SNOW, axisFrame, bars, boxRing, inset, lowest, plain, saddleRoof } from './masonry.js'
import { columnAt, plainSeed } from './parts/building.js'
import { ahead, sidesOf } from './parts/church.js'
import { lettering } from './parts/lettering.js'
import { blockLine, railing } from './parts/railing.js'
import { disc } from './parts/shapes.js'
import { lerp, steps } from './parts/span.js'

/** Tartu raudteejaam from 1876: a wooden station with three higher blocks, and platforms with roofs. */
export const ids = [728145]

const BOARDS = rgb('#bba878')
const TRIM = rgb('#d8d2bd')
const SHADE = rgb('#a9a48f')
const LEDGE = rgb('#6d6f72')
const PLINTH = rgb('#b9b8b2')
const TIN = rgb('#8d9298')
const DOOR = rgb('#a87440')
const CHIMNEY = rgb('#a4573f')
const DARK = rgb('#4b3d33')
const CONCRETE = rgb('#97958f')
const TRODDEN = rgb('#aeb4bf')
const YELLOW = rgb('#b39a45')
const IRON = rgb('#3a4046')
const BLUE = rgb('#1f4f94')
const TUBE = [2.6, 2.3, 1.7]
const LAMP = '#ffdba6'

// Metres in a frame along the building, with +d towards the tracks. Heights are above the floor.
// Outlines and heights come from the laser scan and the map, and the parts of the walls from photos.
const FLOOR = 24.7
const STREET = -1.05
const WING = { d0: -8.45, d1: 6.5, eave: 5.2, ridge: 7.6 }
const MIDDLE = { s0: -5.2, s1: 5.2, d0: -8.45, d1: 7.2, bay: [-2.75, 2.75], out: [0.3, 0.8], eave: 10, ridge: 12.4, over: 0.75 }
const ENDS = [[-29.1, -18.55, -26.75, -21.1], [18.55, 29.2, 21.2, 26.65]].map(([s0, s1, ...bay]) => ({ s0, s1, d0: -11.3, d1: 7.2, bay, out: [0.95, 0.8], eave: 8.3, ridge: 10, over: 0.8 }))
const PORCH = { half: 6.1, front: -12.7, foot: -15, eave: 4.7 }
const CANOPY = { s0: -34.5, s1: 36.4, d1: 11.1, high: 5, low: 4.3 }
const SIDE = { s0: -105, s1: 151, d0: 7.6, d1: 10.6, y: 0.12 }
const ISLAND = { s0: -26, s1: 222, d0: 19.8, d1: 26.1, y: -0.25 }
const SHELTER = { s0: -24, s1: 131, d0: 19.9, d1: 25.7, eave: 3.9, ridge: 4.6 }

const frameOf = () => axisFrame([-922, 706], [-0.643, -0.766], FLOOR)
/** The platform is wider beside the building, below the ends of its roof. */
const PLATFORMS = [[-36, 36.8, 4.2, SIDE.d1, SIDE.y], [SIDE.s0, -36, SIDE.d0, SIDE.d1, SIDE.y], [36.8, SIDE.s1, SIDE.d0, SIDE.d1, SIDE.y], [ISLAND.s0, ISLAND.s1, ISLAND.d0, ISLAND.d1, ISLAND.y]]

/** People walk on the platforms, on the porch and on its steps. */
export function deck() {
  const frame = frameOf()
  const [ox, , oz] = frame.at(0, 0)
  const slope = (x, z) => {
    const d = (x - ox) * frame.n[0] + (z - oz) * frame.n[1]
    return FLOOR + lerp(0, STREET, Math.min(1, Math.max(0, (PORCH.front - d) / (PORCH.front - PORCH.foot))))
  }
  return [
    ...PLATFORMS.map(([s0, s1, d0, d1, y]) => ({ ring: boxRing(frame, s0, s1, d0, d1), height: () => FLOOR + y })),
    { ring: boxRing(frame, -PORCH.half, PORCH.half, PORCH.foot, WING.d0), height: slope },
  ]
}

export const keepOut = () => PLATFORMS.map(([s0, s1, d0, d1]) => boxRing(frameOf(), s0, s1, d0 - 0.5, d1 + 0.5))

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const near = !site.far
  const frame = frameOf()
  const c = { ctx, near, site, random: rng(site.id), low: lowest(site) - FLOOR, frame, ...sidesOf(frame) }
  ctx.roof.surface = surfaceValue(ROOF.tin, 0.4)
  wings(c)
  for (const block of [MIDDLE, ...ENDS]) tall(c, block)
  middleFront(c)
  annex(c)
  porch(c)
  platforms(c)
  canopy(c)
  shelter(c)
  lamps(c)
  ctx.roof.surface = 0
}

/** Turns a place on the street side into a place along that wall. */
const street = (s) => -s

function boards({ ctx }, wall, s0, s1, y0, y1, d = 0) {
  ctx.plaster.surface = surfaceValue(SURFACE.boards, 0.3)
  plain(ctx.plaster, wall, s0, s1, y0, y1, BOARDS, d)
  ctx.plaster.surface = 0
}

/** White window in a wide frame with a small roof above it. A `hall` has no curtains and no book shelves. */
function light(c, wall, s, y, w, h, { columns = 2, rows = 3, share = 0.5, level = [0.4, 0.8], hall = false } = {}) {
  const { ctx, near, random } = c
  const seed = hall ? plainSeed(random, false) : random()
  const on = random() < share ? random.range(...level) : 0.015
  plain(ctx.paint, wall, s - w / 2 - 0.2, s + w / 2 + 0.2, y - 0.1, y + h + 0.22, TRIM, 0.05)
  const o = { s, y, w, h }
  inset(ctx, wall, o, { light: on, lift: 0.07, seed, near })
  if (!near) return
  bars(ctx, { ...wall, at: (a, b, e = 0) => wall.at(a, b, e + 0.03) }, o, TRIM, columns, rows, 0.07)
  ctx.paint.box(wall, s - w / 2 - 0.32, s + w / 2 + 0.32, y + h + 0.2, y + h + 0.34, 0, 0.24, TRIM, { topColour: SNOW })
  ctx.paint.box(wall, s - w / 2 - 0.26, s + w / 2 + 0.26, y - 0.16, y - 0.06, 0, 0.18, TRIM, { topColour: SNOW })
}

function door({ ctx, near }, wall, s, w, h, y = 0) {
  plain(ctx.paint, wall, s - w / 2, s + w / 2, y, y + h, DOOR, 0.05)
  plain(ctx.glow, wall, s - w / 2 + 0.14, s + w / 2 - 0.14, y + h * 0.42, y + h - 0.14, [0.42, 0.29, 0.15], 0.06)
  if (!near) return
  for (const k of [-1, 0, 1]) ctx.paint.box(wall, s + k * (w / 2 - 0.06) - 0.06, s + k * (w / 2 - 0.06) + 0.06, y, y + h, 0, 0.13, DOOR)
  for (const v of [0.42, 0.6, 0.76, 1]) ctx.paint.box(wall, s - w / 2, s + w / 2, y + h * v - 0.05, y + h * v + 0.05, 0, 0.11, DOOR)
}

/** Pale panels below the windows, with a grey ledge above them, and the plinth down to the ground. `gap` is the width of a door in the middle. */
function dado(c, wall, s0, s1, gap = 0) {
  const { ctx, near, low } = c
  if (gap) {
    const middle = (s0 + s1) / 2
    dado(c, wall, s0, middle - gap / 2)
    dado(c, wall, middle + gap / 2, s1)
    return
  }
  plain(ctx.paint, wall, s0, s1, low, 0.02, PLINTH, 0.06)
  ctx.plaster.surface = surfaceValue(SURFACE.uprightBoards, 0.2)
  plain(ctx.plaster, wall, s0, s1, 0.02, 0.72, TRIM, 0.05)
  ctx.plaster.surface = 0
  if (near) ctx.paint.box(wall, s0, s1, 0.72, 0.84, 0, 0.16, LEDGE)
}

/** Eaves board with a row of teeth, as carpenters made them. */
function lace({ ctx, near }, wall, s0, s1, y, d) {
  plain(ctx.paint, wall, s0, s1, y - 0.12, y + 0.1, TRIM, d)
  if (!near) return
  const n = Math.round((s1 - s0) / 0.3)
  const w = (s1 - s0) / n
  for (let k = 0; k < n; k++) ctx.paint.poly([wall.at(s0 + k * w, y - 0.12, d), wall.at(s0 + (k + 1) * w, y - 0.12, d), wall.at(s0 + (k + 0.5) * w, y - 0.32, d)], [wall.n[0], 0, wall.n[1]], TRIM)
}

/** Sloping sheet with boards below it, because people look up at it. */
function cover({ ctx }, points, colour = TIN, below = SHADE) {
  const n = faceNormal(points)
  const up = n[1] < 0 ? n.map((v) => -v) : n
  ctx.roof.poly(points, up, colour)
  ctx.paint.poly(points.map(([x, y, z]) => [x, y - 0.1, z]), up.map((v) => -v), below)
}

/** Two sheets with a ridge that runs away from the wall. */
function saddle(c, wall, s, half, y, rise, d0, d1, colour, below) {
  for (const k of [-1, 1]) cover(c, [wall.at(s + k * half, y, d1), wall.at(s, y + rise, d1), wall.at(s, y + rise, d0), wall.at(s + k * half, y, d0)], colour, below)
}

function chimney({ ctx }, frame, s, d, y0, y1, half = 0.4) {
  ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.4)
  ctx.plaster.box(frame, s - half, s + half, y0, y1, d - half, d + half, CHIMNEY, { back: true })
  ctx.plaster.surface = 0
  ctx.snow.box(frame, s - half - 0.08, s + half + 0.08, y1 - 0.15, y1 + 0.06, d - half - 0.08, d + half + 0.08, CHIMNEY, { back: true, topColour: SNOW })
}

function wings(c) {
  const { ctx, near, left, right, frame } = c
  const { d0, d1, eave, ridge } = WING
  const middle = (d0 + d1) / 2
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-18.6, -5.2] : [5.2, 18.6]
    const front = ahead(right, -d0)
    boards(c, front, -b, -a, 0.7, eave)
    dado(c, front, -b, -a)
    for (const s of steps(a + 1.25, b - 1.25, 5)) light(c, front, street(s), 1.02, 1.35, 2.75, { share: 0.7, hall: true })
    lace(c, front, -b, -a, eave + 0.02, 0.75)
    const back = ahead(left, d1)
    boards(c, back, a, b, 0.7, eave)
    dado(c, back, a, b, 1.4)
    // Windows of the waiting rooms stand in groups of three, with a door between the groups.
    for (const s of [a + 1.7, a + 3.1, a + 4.5, b - 4.5, b - 3.1, b - 1.7]) light(c, back, s, 1.02, 1.05, 2.75, { share: 0.7, hall: true })
    door(c, back, (a + b) / 2, 1.3, 2.9, 0.12)
    for (const [d, sign] of [[d0 - 0.8, -1], [d1 + 0.1, 1]]) cover(c, [frame.at(a, eave - 0.05, d), frame.at(b, eave - 0.05, d), frame.at(b, ridge, middle), frame.at(a, ridge, middle)], TIN, sign < 0 ? TRIM : SHADE)
    chimney(c, frame, side * 10, -2.6, 6.4, 9.2)
    chimney(c, frame, side * 14.5, 0.4, 6.4, 8.7, 0.32)
    chimney(c, frame, side * 8, 0.8, 6.4, 8.4, 0.28)
    if (near) for (const s of [side * 8.4, side * 15.4]) {
      const eye = { ...front, at: (u, y, e = 0) => front.at(u, y, e - 2.2) }
      disc(ctx.paint, eye, { s: street(s), y: 6, r: 0.6, from: 0, to: 180, colour: IRON, parts: 16 })
      disc(ctx.paint, eye, { s: street(s), y: 6, r: 0.72, inner: 0.6, from: 0, to: 180, d: 0.05, colour: TRIM, parts: 16 })
    }
  }
}

/** Block with a gable to the street and to the tracks. A narrower bay stands out below each gable. */
function tall(c, { s0, s1, d0, d1, bay: [b0, b1], out, eave, ridge, over }) {
  const { ctx, near, frame, left, right, front, back } = c
  const middle = s0 < -6 || s0 > 6 ? (b0 + b1) / 2 : 0
  const half = (s1 - s0) / 2 + over
  const rise = ridge - eave + 0.1
  const centre = (s0 + s1) / 2
  const belt = 4.55
  for (const [wall, a, b, outside] of [[ahead(front, -s0), d0, d1, s0 < -6], [ahead(back, s1), -d1, -d0, s1 > 6]]) {
    boards(c, wall, a, b, 0.7, eave)
    lace(c, wall, a - 0.5, b + 0.5, eave - 0.08, over)
    if (near) for (const u of steps(a + 0.3, b - 0.3, 6)) bracket(c, wall, u, eave - 0.1, over)
    dado(c, wall, a, b)
    if (!outside) continue
    ctx.paint.box(wall, a, b, belt, belt + 0.45, 0, 0.1, TRIM, { topColour: LEDGE })
    // Photos show the windows of the end wall to the north. The end wall to the south is a guess.
    for (const d of [-6.2, -4, -1.8, 0.4]) for (const y of [1.3, 5.6]) if (s1 > 6 || d < -5 || d > 0) light(c, wall, wall.n[0] === back.n[0] ? -d : d, y, 0.95, 1.75, { rows: 2, share: 0.4 })
  }
  for (const [side, face, shift, sign] of [[right, -d0, out[0], -1], [left, d1, out[1], 1]]) {
    const wall = ahead(side, face)
    const bay = ahead(side, face + shift)
    const put = (s) => sign * s
    const span = (a, b) => (sign < 0 ? [-b, -a] : [a, b])
    const street0 = sign < 0 && s0 > -6 && s0 < 6
    boards(c, wall, ...span(s0, s1), 0.7, eave)
    dado(c, wall, ...span(s0, s1))
    boards(c, bay, ...span(b0, b1), 0.7, eave + 0.5)
    dado(c, bay, ...span(b0, b1), eave > 9 ? 2.1 : 0)
    for (const [e, k] of [[b0, -1], [b1, 1]]) ctx.plaster.poly([frame.at(e, c.low, sign * face), frame.at(e, c.low, sign * (face + shift)), frame.at(e, eave + 0.5, sign * (face + shift)), frame.at(e, eave + 0.5, sign * face)], [frame.r[0] * k, 0, frame.r[1] * k], BOARDS)
    const floor = eave > 9 ? 6.1 : 5.6
    if (!street0) for (const s of [(s0 + b0) / 2, (s1 + b1) / 2]) light(c, wall, put(s), 1.2, 1.0, 2.2, { share: 0.5 })
    for (const s of [(s0 + b0) / 2, (s1 + b1) / 2]) light(c, wall, put(s), floor, 1.0, 1.9, { share: 0.35 })
    light(c, bay, put(middle), floor, 1.5, 2.1, { columns: 3, share: 0.5 })
    if (eave < 9) light(c, bay, put(middle), 1.2, 1.6, 2.2, { columns: 3, share: 0.5 })
    ctx.paint.box(wall, ...span(s0, s1), eave > 9 ? 5.5 : belt, eave > 9 ? 5.7 : belt + 0.45, 0, 0.1, TRIM, { topColour: LEDGE })
    ctx.paint.box(bay, ...span(b0, b1), eave > 9 ? 5.5 : belt, eave > 9 ? 5.7 : belt + 0.45, 0, 0.1, TRIM, { topColour: LEDGE })
    // Pale panels run below the eaves.
    plain(ctx.paint, wall, ...span(s0, s1), eave - 0.75, eave - 0.1, TRIM, 0.04)
    if (near) for (const s of steps(s0 + 0.25, s1 - 0.25, 7)) if (s < b0 || s > b1) bracket(c, wall, put(s), eave - 0.1, over)
    for (const [a, b] of [[s0 - over, b0 - 0.4], [b1 + 0.4, s1 + over]]) {
      lace(c, wall, ...span(a, b), eave - 0.08, over)
      cover(c, [wall.at(put(a), eave, over), wall.at(put(b), eave, over), wall.at(put(b), eave + 0.45, -0.4), wall.at(put(a), eave + 0.45, -0.4)], TIN, TRIM)
    }
    // Wall below the roof, then the wide gable with its carved boards.
    const gable = (s) => eave + rise * (1 - Math.abs(s - centre) / half)
    ctx.plaster.poly([wall.at(put(s0), gable(s0), 0), wall.at(put(s1), gable(s1), 0), wall.at(put(centre), gable(centre), 0)], [wall.n[0], 0, wall.n[1]], BOARDS)
    const [g, tip] = [Math.min(3.1, (b1 - b0) / 2 + 0.5), eave + rise + 0.12]
    const foot = tip - (rise / half) * g * 1.25
    saddle(c, bay, put(middle), g, foot, tip - foot, -shift - 1.5, 1.25, TIN, TRIM)
    ctx.paint.poly([bay.at(put(middle) - g + 0.5, eave - 0.1, 0.03), bay.at(put(middle) + g - 0.5, eave - 0.1, 0.03), bay.at(put(middle) + g - 0.5, foot, 0.03), bay.at(put(middle), tip - 0.1, 0.03), bay.at(put(middle) - g + 0.5, foot, 0.03)], [bay.n[0], 0, bay.n[1]], TRIM)
    carved(c, ahead(bay, 1.2), put(middle), g, foot, tip - foot)
    if (near) for (const k of [-1, 1]) bracket(c, bay, put(middle) + k * (g - 0.55), foot, 1.2, 1.1)
  }
  saddle(c, left, centre, half, eave, rise, d0 - 0.1, d1 + 0.1)
  for (const s of [centre - 2.2, centre + 2.6]) chimney(c, frame, s, s < centre ? 1.8 : -3.4, ridge - 1.2, ridge + (eave > 9 ? 0.6 : 1.6), 0.38)
}

/** Curved wooden support below the eaves. */
function bracket({ ctx }, wall, s, y, depth, height = 0.75) {
  for (const k of [-1, 1]) ctx.paint.poly([wall.at(s + k * 0.05, y, 0.02), wall.at(s + k * 0.05, y, depth * 0.85), wall.at(s + k * 0.05, y - height * 0.35, depth * 0.45), wall.at(s + k * 0.05, y - height, 0.02)], [wall.r[0] * k, 0, wall.r[1] * k], TRIM)
}

/** Boards along both slopes of a gable, and an arch with a post between them. */
function carved({ ctx, near }, wall, s, half, y, rise) {
  const out = [wall.n[0], 0, wall.n[1]]
  for (const k of [-1, 1]) ctx.paint.poly([wall.at(s + k * half, y - 0.24, 0.06), wall.at(s + k * half, y + 0.05, 0.06), wall.at(s, y + rise + 0.05, 0.06), wall.at(s, y + rise - 0.28, 0.06)], out, TRIM)
  if (!near) return
  ctx.paint.box(wall, s - 0.06, s + 0.06, y + rise * 0.35, y + rise, -0.04, 0.05, TRIM, { back: true })
  ctx.paint.box(wall, s - half * 0.5, s + half * 0.5, y + rise * 0.38, y + rise * 0.5, -0.03, 0.04, TRIM, { back: true })
  for (const u of [-0.24, 0.24]) disc(ctx.paint, wall, { s: s + u * half, y: y + rise * 0.6, r: rise * 0.13, inner: rise * 0.07, d: 0.03, colour: TRIM, parts: 12 })
}

/** Round ornament above the porch, on the middle block. */
function middleFront({ ctx, near, right }) {
  const wall = ahead(right, -MIDDLE.d0 + MIDDLE.out[0])
  plain(ctx.paint, wall, -0.8, 0.8, 8.6, 9.2, TRIM, 0.05)
  if (!near) return
  for (const [r, inner] of [[0.27, 0.22], [0.15, 0.1]]) disc(ctx.paint, wall, { s: 0, y: 8.9, r, inner, d: 0.07, colour: LEDGE, parts: 20 })
}

/** Low glass room at the south end, with a balcony on top. */
function annex(c) {
  const { ctx, near, low, front, frame, left, right } = c
  const [s0, s1, d0, d1] = [-30.85, -29.1, -4.7, 0.6]
  const wall = ahead(front, -s0)
  plain(ctx.paint, wall, d0, d1, low, 4.4, TRIM)
  for (const d of [-3.8, -2.05, -0.3]) light(c, wall, d, 1.1, 1.2, 2.5, { share: 0.3 })
  plain(ctx.paint, ahead(left, d1), s0, s1, low, 4.4, TRIM)
  plain(ctx.paint, ahead(right, -d0), -s1, -s0, low, 4.4, TRIM)
  ctx.paint.box(frame, s0 - 0.2, s1, 4.4, 4.6, d0 - 0.2, d1 + 0.2, TRIM, { back: true, topColour: SNOW })
  const railAt = near ? [4.9, 5.2, 5.5] : [5.5]
  for (const y of railAt) for (const [a, b, e, f] of [[s0 - 0.1, s0, d0, d1], [s0, s1, d0 - 0.1, d0], [s0, s1, d1, d1 + 0.1]]) ctx.paint.box(frame, a, b, y, y + 0.09, e, f, TRIM, { back: true })
  cover(c, [frame.at(s0 - 0.5, 7.4, d0 - 0.4), frame.at(s0 - 0.5, 7.4, d1 + 0.4), frame.at(s1, 7.9, d1 + 0.4), frame.at(s1, 7.9, d0 - 0.4)], TIN, TRIM)
  for (const d of [d0, d1]) ctx.paint.box(frame, s0 - 0.08, s0 + 0.08, 4.6, 7.4, d - 0.08, d + 0.08, TRIM, { back: true })
}

/** Wooden porch with a carved arch, above the wide steps to the street. */
function porch(c) {
  const { ctx, near, low, right, frame } = c
  const { half, front, foot, eave } = PORCH
  const wall = ahead(right, -WING.d0)
  const deep = WING.d0 - front
  const bay = ahead(wall, MIDDLE.out[0])
  door(c, bay, 0, 2, 3)
  disc(ctx.glow, bay, { s: 0, y: 3.75, r: 0.36, d: 0.12, colour: [0.9, 0.86, 0.75], parts: near ? 20 : 8 })
  for (const s of [-3.9, 3.9]) light(c, wall, s, 1.05, 1.3, 2.2, { share: 1, hall: true })
  if (near) {
    disc(ctx.paint, bay, { s: 0, y: 3.75, r: 0.43, inner: 0.35, d: 0.13, colour: IRON, parts: 20 })
    for (const [a, l] of [[2.6, 0.2], [Math.PI / 2 + Math.PI / 3, 0.29]]) ctx.paint.poly([[-0.03, -0.02], [l, 0], [-0.03, 0.02]].map(([q, w]) => bay.at(Math.cos(a) * q - Math.sin(a) * w, 3.75 + Math.sin(a) * q + Math.cos(a) * w, 0.14)), [bay.n[0], 0, bay.n[1]], IRON)
  }
  // Floor and six steps.
  ctx.snow.poly([wall.at(-half, 0, 0), wall.at(half, 0, 0), wall.at(half, 0, deep), wall.at(-half, 0, deep)], [0, 1, 0], PLINTH)
  for (let k = 0; k < 6; k++) ctx.snow.box(wall, -half, half, low, (STREET * k) / 6, 0, deep + ((front - foot) * k) / 5, CONCRETE, { topColour: TRODDEN })
  for (const side of [-1, 1]) {
    ctx.paint.box(wall, side * (half + 0.4) - 0.4, side * (half + 0.4) + 0.4, low, 0.12, 0, deep + 1, PLINTH, { topColour: SNOW })
    const [x, , z] = wall.at(side * (half + 0.4), 0, deep + 0.6)
    ctx.colliders.push({ x, z, r: 0.45 })
  }
  // Pairs of posts carry the roof.
  const edge = ahead(wall, deep - 0.35)
  for (const s of [-5.8, -1.9, 1.9, 5.8]) {
    ctx.paint.box(edge, s - 0.14, s + 0.14, 0, 3.7, -0.14, 0.14, TRIM, { back: true })
    if (near) ctx.paint.box(edge, s - 0.2, s + 0.2, 0, 0.9, -0.2, 0.2, TRIM, { back: true })
    const [x, , z] = edge.at(s, 0, 0)
    ctx.colliders.push({ x, z, r: 0.25 })
    if (Math.abs(s) > 5) {
      ctx.paint.box(wall, s - 0.14, s + 0.14, 0, 3.7, 0.05, 0.3, TRIM)
      ctx.paint.box(frame, street(s) - 0.09, street(s) + 0.09, 3.65, eave - 0.2, front + 0.35, WING.d0, TRIM, { back: true })
    }
    if (near) for (const k of [-1, 1]) if (Math.abs(s + k) < 5.9) ctx.paint.poly([edge.at(s, 2.7, 0.02), edge.at(s + k * 0.95, 3.7, 0.02), edge.at(s + k * 0.7, 3.7, 0.02), edge.at(s, 3, 0.02)], [edge.n[0], 0, edge.n[1]], TRIM)
  }
  for (const [a, b] of [[-5.8, -1.9], [1.9, 5.8]]) {
    for (const y of [3.65, 4.4]) ctx.paint.box(edge, a, b, y, y + 0.12, -0.07, 0.07, TRIM, { back: true })
    // Carved boards fill the space between the beams.
    if (near) for (const s of steps(a + 0.45, b - 0.45, 4)) for (const side of [edge, ahead(edge, 0)]) disc(ctx.paint, side, { s, y: 4.08, r: 0.32, inner: 0.19, colour: TRIM, parts: 12 })
    if (near) for (const s of steps(a, b, 5)) ctx.paint.box(edge, s - 0.04, s + 0.04, 3.7, 4.4, -0.04, 0.04, TRIM, { back: true })
  }
  disc(ctx.paint, edge, { s: 0, y: 3.1, r: 1.95, inner: 1.75, from: 15, to: 165, d: 0.02, colour: TRIM, parts: near ? 40 : 12 })
  const rim = [-half - 0.55, half + 0.55]
  cover(c, [wall.at(rim[0], eave, deep + 0.7), wall.at(rim[1], eave, deep + 0.7), wall.at(rim[1], 5.45, 0), wall.at(rim[0], 5.45, 0)], TIN, TRIM)
  lace(c, wall, rim[0], -2.1, eave - 0.06, deep + 0.72)
  lace(c, wall, 2.1, rim[1], eave - 0.06, deep + 0.72)
  saddle(c, wall, 0, 2.3, eave - 0.05, 0.95, 0.4, deep + 0.85, TIN, TRIM)
  carved(c, ahead(wall, deep + 0.8), 0, 2.3, eave - 0.05, 0.95)
}

function platforms(c) {
  const { ctx, near, low, frame } = c
  for (const [s0, s1, d0, d1, y] of PLATFORMS) {
    const count = near ? Math.ceil((s1 - s0) / 16) : 1
    const at = steps(s0, s1, count)
    for (let k = 0; k < count; k++) ctx.snow.poly([frame.at(at[k], y, d0), frame.at(at[k], y, d1), frame.at(at[k + 1], y, d1), frame.at(at[k + 1], y, d0)], [0, 1, 0], TRODDEN)
    for (const [d, sign] of [[d0, -1], [d1, 1]]) ctx.paint.poly([frame.at(s0, low, d), frame.at(s1, low, d), frame.at(s1, y, d), frame.at(s0, y, d)], [frame.n[0] * sign, 0, frame.n[1] * sign], CONCRETE)
    for (const [s, sign] of [[s0, -1], [s1, 1]]) ctx.paint.poly([frame.at(s, low, d0), frame.at(s, low, d1), frame.at(s, y, d1), frame.at(s, y, d0)], [frame.r[0] * sign, 0, frame.r[1] * sign], CONCRETE)
    // The line that keeps people away from the edge is swept.
    for (const d of y < 0 ? [d0 + 0.75, d1 - 0.75] : [d1 - 0.75]) ctx.paint.poly([frame.at(s0, y + 0.015, d - 0.07), frame.at(s0, y + 0.015, d + 0.07), frame.at(s1, y + 0.015, d + 0.07), frame.at(s1, y + 0.015, d - 0.07)], [0, 1, 0], YELLOW)
  }
  // A driveway passes below the platform at the north end.
  railing(ctx, frame, { s0: 29.6, s1: 62, d: 7.7, height: () => SIDE.y, rails: [[0.55, 0.04], [1.05, 0.06]], colour: IRON, far: !near })
  blockLine(ctx, frame, 36.8, 62, 7.7, 0.35)
}

/** Post with braces to both sides, below a beam at `top`. */
function post({ ctx, near }, frame, s, d, y, top, colour, reach = 0.95) {
  const builder = colour === TRIM ? ctx.paint : ctx.wood
  builder.box(frame, s - 0.12, s + 0.12, y, top, d - 0.12, d + 0.12, colour, { back: true })
  const [x, , z] = frame.at(s, 0, d)
  ctx.colliders.push({ x, z, r: 0.22 })
  if (!near) return
  for (const k of [-1, 1]) for (const n of [-1, 1]) builder.poly([frame.at(s, top - reach - 0.12, d + n * 0.05), frame.at(s + k * reach, top - 0.12, d + n * 0.05), frame.at(s + k * reach, top + 0.08, d + n * 0.05), frame.at(s, top - reach + 0.1, d + n * 0.05)], [frame.n[0] * n, 0, frame.n[1] * n], colour)
}

const tube = ({ ctx }, frame, s, d, y, half = 0.65) => ctx.glow.box(frame, s - half, s + half, y, y + 0.06, d - 0.06, d + 0.06, TUBE, { back: true })

/** Roof on posts along the whole building, above the first platform. */
function canopy(c) {
  const { ctx, near, frame, left } = c
  const { s0, s1, d1, high, low } = CANOPY
  const beam = low + 0.05
  cover(c, [frame.at(s0, high, WING.d1), frame.at(s1, high, WING.d1), frame.at(s1, low, d1), frame.at(s0, low, d1)], TIN, TRIM)
  lace(c, left, s0, s1, low - 0.02, d1)
  // Beyond the building the roof has a second slope.
  for (const [a, b] of [[s0, -29.2], [29.3, s1]]) {
    cover(c, [frame.at(a, high, WING.d1), frame.at(b, high, WING.d1), frame.at(b, 4.6, 3.6), frame.at(a, 4.6, 3.6)], TIN, TRIM)
    for (const s of [a + 0.6, b - 0.8]) post(c, frame, s, 4.4, SIDE.y, 4.5, TRIM)
  }
  ctx.paint.box(frame, s0, s1, beam - 0.2, beam, 9.9, 10.1, TRIM, { back: true })
  const spots = steps(s0 + 0.8, s1 - 0.8, 16)
  spots.forEach((s, i) => {
    post(c, frame, s, 10, SIDE.y, beam - 0.1, TRIM)
    if (near) ctx.paint.box(frame, s - 0.07, s + 0.07, 4.25, 4.45, WING.d1, 11, TRIM, { back: true })
    if (i % 2) return
    const at = Math.min(s + 2.1, s1 - 1)
    tube(c, frame, at, 8.7, 4.1)
    ctx.field.add(...frame.at(at, 3.6, 8.7), LAMP, 9, 10)
  })
  // The main door to the trains, with the name of the town above it.
  const wall = ahead(left, MIDDLE.d1 + MIDDLE.out[1])
  door(c, wall, 0, 2, 2.9, 0.12)
  plain(ctx.paint, wall, -1.05, 1.05, 3.25, 3.8, TRIM, 0.08)
  lettering(ctx.paint, wall, 'TARTU', { s: 0, y: 3.38, height: 0.3, colour: IRON, sides: false, d: 0.08, depth: 0.02 })
  if (near) for (const s of [-1.75, 1.75]) plain(ctx.paint, wall, s - 0.2, s + 0.2, 1.4, 2.9, TRIM, 0.05)
}

/** Long roof on the platform between the tracks. Newer photos show only its end, so the middle is a guess. */
function shelter(c) {
  const { ctx, near, frame, left, right } = c
  const { s0, s1, d0, d1, eave, ridge } = SHELTER
  const middle = (d0 + d1) / 2
  for (const d of [d0, d1]) cover(c, [frame.at(s0, eave, d), frame.at(s1, eave, d), frame.at(s1, ridge, middle), frame.at(s0, ridge, middle)], TIN, DARK)
  plain(ctx.wood, ahead(left, d1), s0, s1, eave - 0.2, eave + 0.05, DARK)
  plain(ctx.wood, ahead(right, -d0), -s1, -s0, eave - 0.2, eave + 0.05, DARK)
  ctx.wood.box(frame, s0, s1, ridge - 0.4, ridge - 0.15, middle - 0.1, middle + 0.1, DARK, { back: true })
  const spots = steps(s0 + 1.5, s1 - 1.5, 26)
  spots.forEach((s, i) => {
    post(c, frame, s, middle, ISLAND.y, ridge - 0.3, DARK, 1.1)
    if (near) for (const k of [-1, 1]) for (const n of [-1, 1]) ctx.wood.poly([frame.at(s + n * 0.05, 2.8, middle), frame.at(s + n * 0.05, eave - 0.05, middle + k * 2.6), frame.at(s + n * 0.05, eave + 0.12, middle + k * 2.6), frame.at(s + n * 0.05, 3.05, middle)], [frame.r[0] * n, 0, frame.r[1] * n], DARK)
    if (i % 2 || i === 26) return
    tube(c, frame, s + 2.9, middle - 1.2, 3.85)
    ctx.field.add(...frame.at(s + 2.9, 3.4, middle), LAMP, 10, 11)
  })
  for (const s of [spots[4], spots[12], spots[20]]) nameBoard(c, s + 2.9, middle)
  for (const s of [spots[2], spots[8], spots[16], spots[22]]) bench(c, s + 2.9, middle)
}

/** Blue board with the name of the station, to be read from both platforms. */
function nameBoard({ ctx, left, right }, s, d) {
  for (const [wall, at, e] of [[left, s, d], [right, street(s), -d]]) {
    const board = ahead(wall, e + 0.04)
    plain(ctx.paint, board, at - 1.3, at + 1.3, 2.35, 3, BLUE)
    lettering(ctx.paint, board, 'TARTU', { s: at, y: 2.5, height: 0.36, colour: TRIM, sides: false, d: 0, depth: 0.02 })
  }
}

function bench({ ctx, near, frame }, s, d) {
  const y = ISLAND.y
  ctx.wood.box(frame, s - 1, s + 1, y + 0.42, y + 0.48, d - 0.45, d + 0.45, DOOR, { back: true })
  if (near) for (const k of [-0.85, 0.85]) ctx.metal.box(frame, s + k - 0.04, s + k + 0.04, y, y + 0.42, d - 0.4, d + 0.4, IRON, { back: true })
  const [x, , z] = frame.at(s, 0, d)
  for (const k of [-0.6, 0.6]) ctx.colliders.push({ x: x + frame.r[0] * k, z: z + frame.r[1] * k, r: 0.5 })
}

/** Lamps on posts where the platforms have no roof, and two lamps in the porch. */
function lamps({ ctx, near, frame, right }) {
  for (const [list, d, y, turn] of [[[-95, -75, -55, 50, 72, 94, 116, 138], 7.9, SIDE.y, 1], [[142, 163, 184, 205], 22.9, ISLAND.y, 0]]) {
    for (const s of list) {
      const [x, h, z] = frame.at(s, y, d)
      columnAt(ctx.metal, [x, h, z], h + 5.2, 0.06, IRON, near ? 8 : 4)
      ctx.colliders.push({ x, z, r: 0.2 })
      for (const k of turn ? [1] : [-1, 1]) {
        ctx.metal.box(frame, s - 0.1, s + 0.1, y + 5.1, y + 5.22, d + (k < 0 ? -0.95 : 0), d + (k < 0 ? 0 : 0.95), IRON, { back: true })
        ctx.glow.box(frame, s - 0.09, s + 0.09, y + 5.06, y + 5.1, d + k * 0.65 - 0.25, d + k * 0.65 + 0.25, TUBE, { back: true })
      }
      ctx.field.add(...frame.at(s, y + 4.6, d + turn * 0.8), LAMP, 30, 17)
    }
  }
  const wall = ahead(right, -WING.d0)
  for (const s of [-3.4, 3.4]) {
    ctx.glow.box(wall, s - 0.14, s + 0.14, 4.3, 4.45, 1.9, 2.2, TUBE, { back: true })
    ctx.field.add(...wall.at(s, 3.9, 2.1), LAMP, 12, 10)
  }
  // Small lamps light the boards of the front from the ground.
  for (const s of [-24, -12, 12, 24]) ctx.field.add(...wall.at(s, 1.6, Math.abs(s) > 20 ? 5.6 : 2.6), LAMP, 7, 10)
}
