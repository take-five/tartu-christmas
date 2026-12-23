import * as THREE from 'three'
import { gable, opening, windowFrame, windowTrim } from '../city/facade.js'
import { rgb } from '../geo/MeshBuilder.js'
import { WARM, WHITE } from '../light/Bulbs.js'
import { rng } from '../random.js'
import { SNOW, band, cell, hipRoof, lowest, plain, saddleRoof, wallsOf } from './masonry.js'

export const ids = [245967087]

// Volumes from the building parts in OpenStreetMap. Roof heights from the LOD2 model.
const MAIN = [[-147.31, -145.39], [-138.47, -76.24], [-157.69, -73.78], [-166.53, -142.93]]
const WINGS = [
  { ring: [[-175.21, -145.17], [-173.3, -130.3], [-205.37, -126.17], [-207.31, -141.05]], eave: 10.6, slope: 0.31 },
  { ring: [[-196.33, -64.84], [-198.2, -79.21], [-165.65, -83.34], [-163.77, -69.19]], eave: 11.1, slope: 0.29 },
]
// The assembly hall stands out of the back wall under its own gable.
const HALL = [[-160.55, -96.09], [-162.23, -95.88], [-165.49, -120.77], [-163.73, -121.0]]

const WALL = rgb('#dcd6cb')
const STONE = rgb('#aca794')
const GROOVE = rgb('#7d7868')
const PLINTH = rgb('#cbb09c')
const TRIM = rgb('#f7f4ed')
const GOLD = rgb('#dda63c')
const GRANITE = rgb('#b39c90')
const ROOF = rgb('#6d7a74')
const DOOR = rgb('#d9d4c8')

const [STOREY1, STOREY2, FRIEZE, EAVE] = [2.1, 5.4, 13.8, 15.4]
// Portico in metres along the front wall and out of it.
const PORTICO = { s0: 23.3, s1: 46.3, depth: 3.4, floor: 0.75, columns: 6, foot: 1.95, head: 13.3 }

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const random = rng(site.id)
  const near = !site.far
  const base = site.ground(-139.5, -111.2)
  const low = lowest(site) - base
  const walls = wallsOf(MAIN, base)
  const [front, south, back, north] = walls

  facade(ctx, front, { bays: [...Array(7)].map((_, k) => 1.9 + k * 3.02), random, near, main: true })
  portico(ctx, front, { random, near })
  facade(ctx, front, { bays: [...Array(7)].map((_, k) => front.length - 1.9 - (6 - k) * 3.02), random, near, main: true })
  for (const side of [south, north]) facade(ctx, side, { bays: [...Array(5)].map((_, k) => (k + 0.5) * (side.length / 5)), random, near })
  facade(ctx, back, { plainTrim: true, bays: [...Array(19)].map((_, k) => (k + 0.5) * (back.length / 19)), random, near })
  for (const wall of walls) {
    plain(ctx.plaster, wall, 0, wall.length, low, 0, PLINTH)
    if (near) triglyphs(ctx, wall, wall === front ? [[0.5, 22], [47.6, wall.length - 0.5]] : [[0.5, wall.length - 0.5]])
  }
  entablature(ctx, MAIN, base, near)
  hipRoof(ctx, MAIN, base + EAVE + 0.1, 0.7, ROOF, { over: 0.75 })
  for (const s of [12.5, 23.5, 46.5, 57.5]) chimney(ctx, front, s)
  uplights(ctx, front)

  hall(ctx, base, low, random)
  for (const wing of WINGS) addWing(ctx, wing, base, low, random, near)
}

/** The horizontal range of wall cells that a list of window axes covers. */
function cellsOf(bays) {
  const step = bays.length > 1 ? bays[1] - bays[0] : 3
  return bays.map((s) => [s - step / 2, s + step / 2])
}

function facade(ctx, wall, { bays, random, near, main = false, plainTrim = false }) {
  const cells = cellsOf(bays)
  const [from, to] = [cells[0][0], cells.at(-1)[1]]
  const edges = main ? [[from < 5 ? 0 : 46.9, from], [to, to > 40 ? wall.length : 22.7]] : []
  for (const [a, b] of edges) storeyWalls(ctx, wall, a, b)
  const rows = [
    { y0: 0, y1: STOREY1, y: 0.35, w: 1.1, h: 1.0, colour: PLINTH },
    { y0: STOREY1, y1: STOREY2, y: 2.55, w: 1.25, h: 2.0, colour: STONE },
    { y0: STOREY2, y1: 9.9, y: 6.4, w: 1.25, h: 2.55, colour: WALL },
    { y0: 9.9, y1: EAVE, y: 11.0, w: 1.25, h: 1.75, colour: WALL },
  ]
  rows.forEach((row, level) => bays.forEach((s, k) => {
    const o = { s, w: row.w, y: row.y, h: row.h }
    const on = random() < (level ? 0.34 : 0.1) ? random.range(0.4, 0.9) : 0.02
    cell(ctx, near, wall, { s0: cells[k][0], s1: cells[k][1], y0: row.y0, y1: row.y1 }, o, row.colour, on, random)
    if (main && level === 2) star(ctx, wall, s)
    if (!near || !level) return
    windowFrame(ctx, wall, o, TRIM, { transom: 0.66 })
    if (plainTrim) return
    if (level === 1) windowTrim(ctx, wall, o, TRIM)
    else {
      ctx.plaster.box(wall, s - 0.75, s + 0.75, o.y - 0.12, o.y, 0, 0.1, TRIM)
      ctx.snow.box(wall, s - 0.72, s + 0.72, o.y, o.y + 0.04, 0, 0.09, SNOW)
    }
    if (level === 2) relief(ctx, wall, s)
  }))
  if (!near) return
  if (!plainTrim) grooves(ctx, wall, bays, edges)
  if (!main) return
  const [a, b] = [edges[0][0], edges[1][1]]
  ctx.plaster.box(wall, a, b, STOREY2, STOREY2 + 0.26, 0, 0.12, TRIM)
  ctx.plaster.box(wall, a, b, STOREY1 - 0.12, STOREY1 + 0.03, 0, 0.1, TRIM)
}

function storeyWalls(ctx, wall, a, b) {
  for (const [y0, y1, colour] of [[0, STOREY1, PLINTH], [STOREY1, STOREY2, STONE], [STOREY2, EAVE, WALL]]) plain(ctx.plaster, wall, a, b, y0, y1, colour)
}

/** Dark joints between the stone courses of the ground floor. */
function grooves(ctx, wall, bays, edges) {
  const stops = [...edges.flat(), ...bays.flatMap((s) => [s - 0.8, s + 0.8])]
  const ends = [Math.min(...stops, bays[0] - 1.5), Math.max(...stops, bays.at(-1) + 1.5)]
  for (let y = STOREY1 + 0.45; y < STOREY2 - 0.2; y += 0.42) {
    let s = ends[0]
    for (const bay of bays) {
      plain(ctx.plaster, wall, s, bay - 0.8, y, y + 0.07, GROOVE, 0.012)
      s = bay + 0.8
    }
    plain(ctx.plaster, wall, s, ends[1], y, y + 0.07, GROOVE, 0.012)
  }
}

/** Gilded ornament between the two upper rows of windows. */
function relief(ctx, wall, s) {
  ctx.plaster.box(wall, s - 0.62, s + 0.62, 9.72, 10.34, 0, 0.05, TRIM)
  ctx.paint.box(wall, s - 0.56, s + 0.56, 9.78, 10.28, 0, 0.07, rgb('#e8ddc4'))
  // A running scroll: half rings that open up and down in turn.
  for (let k = 0; k < 5; k++) {
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(...wall.at(s + (k - 2) * 0.2, 10.03, 0.08))
    ctx.paint.add(new THREE.TorusGeometry(k === 2 ? 0.17 : 0.13, 0.045, 3, 6, Math.PI * 1.3).rotateZ(k % 2 ? Math.PI : 0), m, GOLD)
  }
}

/** The university hangs paper stars in the first-floor windows at Christmas. */
function star(ctx, wall, s) {
  for (const [ds, y] of [[-0.28, 7.5], [0.28, 7.8]]) ctx.bulbs.add(...wall.at(s + ds, y, 0.03), WARM, 0.12)
}

function entablature(ctx, ring, base, near) {
  const profile = near
    ? [[0, FRIEZE - 0.5], [0.12, FRIEZE - 0.45], [0.12, FRIEZE - 0.1], [0.05, FRIEZE - 0.05]]
    : [[0, FRIEZE - 0.5], [0.1, FRIEZE - 0.4], [0.05, FRIEZE - 0.05]]
  band(ctx.plaster, ring, base, profile, TRIM)
  band(ctx.plaster, ring, base, [[0, EAVE - 0.15], [0.35, EAVE - 0.05], [0.7, EAVE], [0.75, EAVE + 0.32], [0.4, EAVE + 0.34]], TRIM)
  if (!near) return
  // The portico stands in the middle of the front, so facade() draws the front bands.
  const skipFront = (i) => i === 0
  band(ctx.plaster, ring, base, [[0, STOREY2 - 0.02], [0.12, STOREY2 + 0.04], [0.12, STOREY2 + 0.26], [0, STOREY2 + 0.28]], TRIM, skipFront)
  band(ctx.plaster, ring, base, [[0.1, STOREY1 - 0.12], [0.1, STOREY1], [0, STOREY1 + 0.05]], TRIM, skipFront)
}

/** Doric frieze: pairs of white blocks under the cornice. */
function triglyphs(ctx, wall, ranges, d = 0) {
  for (const [a, b] of ranges) {
    const count = Math.round((b - a) / 1.51)
    for (let k = 0; k <= count; k++) {
      const s = a + ((b - a) * k) / count
      for (const ds of [-0.2, 0, 0.2]) ctx.plaster.box(wall, s + ds - 0.075, s + ds + 0.075, FRIEZE + 0.05, EAVE - 0.25, d, d + 0.09, TRIM)
      ctx.plaster.box(wall, s - 0.34, s + 0.34, EAVE - 0.22, EAVE - 0.04, d, d + 0.55, TRIM)
    }
  }
}

function portico(ctx, wall, { random, near }) {
  const { s0, s1, depth, floor, columns, foot, head } = PORTICO
  const middle = (s0 + s1) / 2
  const step = (s1 - s0 - 2.0) / (columns - 1)
  const axis = (k) => s0 + 1.0 + k * step
  const out = [wall.n[0], 0, wall.n[1]]

  // The wall behind the columns has five bays with three doors.
  const bays = [0, 1, 2, 3, 4].map((k) => axis(k) + step / 2)
  const cells = cellsOf(bays)
  for (const [a, b] of [[s0, cells[0][0]], [cells[4][1], s1]]) storeyWalls(ctx, wall, a, b)
  bays.forEach((s, k) => {
    const door = k > 0 && k < 4
    const range = { s0: cells[k][0], s1: cells[k][1] }
    const rows = [
      { y0: 0, y1: STOREY2, o: door ? { s, w: k === 2 ? 1.9 : 1.5, y: floor, h: k === 2 ? 3.7 : 3.4, solid: DOOR } : { s, w: 1.25, y: 2.55, h: 2.0 }, colour: STONE },
      { y0: STOREY2, y1: 9.9, o: { s, w: 1.3, y: 6.4, h: 2.55 }, colour: WALL },
      { y0: 9.9, y1: EAVE, o: { s, w: 1.3, y: 11.0, h: 1.75 }, colour: WALL },
    ]
    rows.forEach(({ y0, y1, o, colour }, level) => {
      const on = random() < 0.5 ? random.range(0.5, 1) : 0.02
      cell(ctx, near, wall, { ...range, y0, y1 }, o, colour, on, random)
      if (level === 1) star(ctx, wall, s)
      if (!near) return
      if (o.solid) doorLeaves(ctx, wall, o)
      else windowFrame(ctx, wall, o, TRIM)
      if (!level) windowTrim(ctx, wall, o, TRIM)
      if (level === 1) relief(ctx, wall, s)
    })
  })
  if (near) {
    grooves(ctx, wall, bays, [])
    ctx.plaster.box(wall, s0, s1, STOREY2, STOREY2 + 0.26, 0, 0.12, TRIM)
  }
  // Side piers close the space behind the columns, one step out of the front wall.
  for (const s of [s0 - 0.65, s1 + 0.65]) {
    ctx.plaster.box(wall, s - 0.65, s + 0.65, 0, STOREY1, 0, 1.75, PLINTH)
    ctx.plaster.box(wall, s - 0.65, s + 0.65, STOREY1, STOREY2, 0, 1.7, STONE)
    ctx.plaster.box(wall, s - 0.65, s + 0.65, STOREY2, EAVE, 0, 1.7, WALL)
  }

  podium(ctx, wall, axis, near)
  for (let k = 0; k < columns; k++) column(ctx, wall, axis(k), depth - 1.0, foot, head, near)

  // Entablature, pediment and the roof that runs back into the main roof.
  ctx.plaster.box(wall, s0, s1, head, FRIEZE, 1.2, depth, TRIM, { back: true })
  ctx.plaster.box(wall, s0, s1, FRIEZE, EAVE, 0, depth - 0.06, WALL)
  ctx.plaster.box(wall, s0 - 0.6, s1 + 0.6, EAVE, EAVE + 0.32, 0, depth + 0.6, TRIM)
  if (near) triglyphs(ctx, wall, [[s0 + 0.4, s1 - 0.4]], depth - 0.06)
  const [width, y, rise] = [s1 - s0 + 1.2, EAVE + 0.32, 4.3]
  ctx.plaster.poly([wall.at(s0, y, depth - 0.1), wall.at(s1, y, depth - 0.1), wall.at(middle, y + rise, depth - 0.1)], out, WALL)
  gable(ctx, wall, middle, width, y, rise, depth + 0.6, WALL, TRIM)
  saddleRoof(ctx.roof, wall, middle, width + 0.2, y + 0.4, rise + 0.05, -9.4, depth + 0.5, ROOF)
  const [x, , z] = wall.at(middle, 0, depth - 0.06)
  ctx.paint.add(new THREE.CircleGeometry(0.42, 20), new THREE.Matrix4().makeRotationY(Math.atan2(wall.n[0], wall.n[1])).setPosition(x, wall.at(0, y + 1.7)[1], z), rgb('#3b3a38'))
  pedimentNet(ctx, wall, middle, y, rise, depth)
  flag(ctx, wall, middle, y + rise + 0.6)
}

function doorLeaves(ctx, wall, o) {
  const [l, r, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y + o.h]
  ctx.paint.box(wall, l, r, t - 0.85, t - 0.78, -0.2, -0.12, TRIM)
  ctx.paint.box(wall, o.s - 0.03, o.s + 0.03, o.y, t - 0.8, -0.2, -0.14, GROOVE)
  for (const side of [-1, 1]) for (const [y0, y1] of [[0.25, 1.1], [1.3, 2.4]]) {
    ctx.paint.box(wall, o.s + side * o.w * 0.25 - o.w * 0.16, o.s + side * o.w * 0.25 + o.w * 0.16, o.y + y0, o.y + y1, -0.2, -0.15, TRIM)
  }
  for (const [s, y0, y1] of [[l - 0.1, o.y, t + 0.2], [r + 0.1, o.y, t + 0.2]]) ctx.plaster.box(wall, s - 0.1, s + 0.1, y0, y1, 0, 0.1, TRIM)
  ctx.plaster.box(wall, l - 0.3, r + 0.3, t + 0.05, t + 0.25, 0, 0.2, TRIM)
}

/** Granite blocks under the columns, with stairs between the four middle ones. */
function podium(ctx, wall, axis, near) {
  const { s0, s1, depth, floor, foot } = PORTICO
  for (const [a, b, d0] of [[s0, axis(1) + 1.05, 0], [axis(4) - 1.05, s1, 0], [axis(2) - 1.05, axis(2) + 1.05, 1.35], [axis(3) - 1.05, axis(3) + 1.05, 1.35]]) {
    ctx.plaster.box(wall, a, b, 0, foot - 0.4, d0, depth + 0.02, GRANITE, { back: true, topColour: SNOW })
  }
  const [a, b] = [axis(1) + 1.05, axis(4) - 1.05]
  ctx.plaster.box(wall, a, b, 0, floor + 0.01, 0, 1.9, rgb('#8d8983'))
  const count = near ? 5 : 1
  for (let k = 0; k < count; k++) ctx.plaster.box(wall, a, b, 0, floor * (1 - (k + 1) / (count + 1)), 1.9, 1.9 + (k + 1) * 0.3, rgb('#8d8983'), { topColour: SNOW })
}

function column(ctx, wall, s, d, foot, head, near) {
  const m = (y) => new THREE.Matrix4().setPosition(...wall.at(s, y, d))
  const sides = near ? 24 : 8
  ctx.plaster.box(wall, s - 1.0, s + 1.0, foot - 0.4, foot - 0.18, d - 1.0, d + 1.0, GRANITE, { back: true })
  ctx.plaster.add(new THREE.CylinderGeometry(0.93, 0.98, 0.18, sides), m(foot - 0.09), GRANITE)
  const height = head - 0.75 - foot
  ctx.plaster.add(new THREE.CylinderGeometry(0.7, 0.86, height, sides, 1, true), m(foot + height / 2), TRIM)
  ctx.plaster.add(new THREE.CylinderGeometry(0.98, 0.72, 0.4, sides), m(head - 0.55), TRIM)
  ctx.plaster.box(wall, s - 1.0, s + 1.0, head - 0.35, head, d - 1.0, d + 1.0, TRIM, { back: true })
  // Strings of small lights hang down every column in December.
  const strings = 16
  for (let k = 0; k < strings; k++) {
    const a = (k / strings) * Math.PI * 2
    const p = (y, r) => wall.at(s + Math.sin(a) * r, y, d + Math.cos(a) * r)
    ctx.bulbs.line([p(head - 0.8, 0.74), p(foot + 0.1, 0.9)], 0.42, WHITE.map((c) => c * 0.8), 0.026, 0.25)
  }
  if (!near) return
  for (const [y, r] of [[foot + 0.12, 0.95], [foot + height * 0.68, 0.78]]) {
    ctx.fabric.add(new THREE.TorusGeometry(r, 0.09, 5, 18).rotateX(Math.PI / 2), m(y), rgb('#1f3a26'))
  }
}

function pedimentNet(ctx, wall, middle, y, rise, depth) {
  for (let row = 0.4; row < rise - 0.7; row += 0.34) {
    const half = 11.2 * (1 - (row + 0.55) / rise)
    for (let s = -half; s <= half; s += 0.42) ctx.bulbs.add(...wall.at(middle + s, y + row, depth - 0.02), WHITE.map((c) => c * 0.6), 0.024, 0.25)
  }
}

function flag(ctx, wall, s, y) {
  const top = 23.9
  ctx.metal.box(wall, s - 0.05, s + 0.05, y - 0.5, top, 2.6, 2.7, rgb('#d8d8d4'), { back: true })
  const colours = ['#3f7fc1', '#15161a', '#eef0f2'].map(rgb)
  colours.forEach((colour, k) => {
    // The cloth hangs in a light wind: three short folds.
    const y1 = top - 0.1 - k * 0.42
    for (let f = 0; f < 3; f++) {
      const [a, b] = [f, f + 1].map((i) => ({ s: s + 0.05 + i * 0.55, d: 2.65 + (i % 2) * 0.22, y: y1 - i * 0.14 }))
      ctx.fabric.poly([wall.at(a.s, a.y - 0.42, a.d), wall.at(b.s, b.y - 0.42, b.d), wall.at(b.s, b.y, b.d), wall.at(a.s, a.y, a.d)], [wall.n[0], 0, wall.n[1]], colour)
    }
  })
}

function chimney(ctx, wall, s) {
  ctx.plaster.box(wall, s - 1.2, s + 1.2, 19.8, 24.3, -10.2, -8.9, TRIM, { back: true })
  ctx.plaster.box(wall, s - 1.35, s + 1.35, 24.3, 24.55, -10.35, -8.75, WALL, { back: true })
  ctx.snow.box(wall, s - 1.3, s + 1.3, 24.55, 24.7, -10.3, -8.8, SNOW, { back: true })
}

/** Warm floodlights on the ledges light the frieze, and lamps light the ground floor. */
function uplights(ctx, wall) {
  const { s0, s1, depth } = PORTICO
  const add = (s, y, d, colour, power, radius) => ctx.field.add(...wall.at(s, y, d), colour, power, radius)
  for (let k = 0; k < 7; k++) {
    for (const s of [1.9 + k * 3.02, wall.length - 1.9 - k * 3.02]) add(s, FRIEZE + 0.1, 1.2, '#ffb45c', 5, 5)
  }
  for (let k = 0; k < 8; k++) add(s0 + ((k + 0.5) / 8) * (s1 - s0), FRIEZE + 0.2, depth + 1.2, '#ffb45c', 5.5, 5)
  for (const s of [5, 13, 20, 49.7, 57, 65]) add(s, 1.6, 2.2, '#ffb266', 6, 9)
  for (const s of [27, 31, 34.8, 38.6, 42.6]) add(s, 4.4, 1.2, '#ffb971', 6, 9)
  for (const s of [25, 32, 37.6, 44.6]) add(s, 1.6, depth + 1.6, '#ffd9b0', 3, 7)
  for (const s of [27, 34.8, 42.6]) add(s, 9, depth + 2.5, '#ffe2bd', 9, 12)
}

function hall(ctx, base, low, random) {
  const [, back] = wallsOf(HALL, base)
  const bays = [0, 1, 2, 3, 4, 5, 6].map((k) => (k + 0.5) * (back.length / 7))
  const cells = cellsOf(bays)
  plain(ctx.plaster, back, 0, back.length, low, STOREY2, STONE)
  bays.forEach((s, k) => {
    const o = { s, w: 1.7, y: 6.4, h: 4.6, arch: true }
    opening(ctx, back, { s0: cells[k][0], s1: cells[k][1], y0: STOREY2, y1: EAVE }, o, WALL, random.range(0.5, 0.8), random)
  })
  for (const s of [0, back.length]) {
    const side = s ? [back.r[0], 0, back.r[1]] : [-back.r[0], 0, -back.r[1]]
    ctx.plaster.poly([back.at(s, low, 0), back.at(s, low, -2), back.at(s, EAVE, -2), back.at(s, EAVE, 0)], side, WALL)
  }
  gable(ctx, back, back.length / 2, back.length + 1, EAVE + 0.1, 4.5, 0.6, WALL, TRIM)
  saddleRoof(ctx.roof, back, back.length / 2, back.length + 1.2, EAVE + 0.4, 4.6, -8, 0.5, ROOF)
}

function addWing(ctx, { ring, eave, slope }, base, low, random, near) {
  for (const wall of wallsOf(ring, base)) {
    const count = Math.round(wall.length / 3.4)
    const step = wall.length / count
    plain(ctx.plaster, wall, 0, wall.length, low, 1.6, PLINTH)
    for (let level = 0; level < 3; level++) {
      const [y0, y1] = [[1.6, 4.6], [4.6, 7.8], [7.8, eave]][level]
      for (let k = 0; k < count; k++) {
        const o = { s: (k + 0.5) * step, w: 1.2, y: y0 + 0.8, h: Math.min(1.9, y1 - y0 - 1.0) }
        cell(ctx, near, wall, { s0: k * step, s1: (k + 1) * step, y0, y1 }, o, level ? WALL : STONE, random() < 0.3 ? random.range(0.4, 0.9) : 0.02, random)
      }
    }
  }
  band(ctx.plaster, ring, base, [[0, eave - 0.35], [0.45, eave], [0.45, eave + 0.22]], TRIM)
  hipRoof(ctx, ring, base + eave + 0.15, slope, ROOF, { over: 0.5 })
}
