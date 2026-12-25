import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { edge } from '../../geo/polygon.js'
import { WARM } from '../../light/Bulbs.js'
import { BOARD, DARK, LAMP, LIGHT, STEEL } from './looks.js'
import { name } from './letters.js'
import { FRAME, POST, at, east, north, west } from './plan.js'

// Lamps with two arms stand on the green strips between the rows. Photos show the kind, and the places between them are a guess.
const LAMPS = {
  west: [[-89, 6], [-89, -24], [-89, -58], [-89, -88], [-69, 12], [-69, -20], [-69, -56], [-69, -86], [-45.5, -8], [-45.5, -52], [-45.5, -88], [-18, 24], [19, 22], [35, 9], [64, 9], [93.5, 8], [47.5, 28], [81, 33]],
  east: [[152, 24], [152, 2], [173, 23], [191, 40], [191, 10], [208.5, 8], [208.5, 34], [228, 26], [246, 8], [246, 32], [265, 8], [265, 30], [164.5, 60], [208.5, 62], [145, 78]],
}
// The dark strips of tall narrow shrubs are on the aerial photo.
const THUJAS = [...Array.from({ length: 12 }, (_, k) => [-45, 2 - k * 3.1]), ...Array.from({ length: 14 }, (_, k) => [-46, -49 - k * 3.4]), ...Array.from({ length: 7 }, (_, k) => [-36.5, -9 - k * 3.4]), ...Array.from({ length: 7 }, (_, k) => [-36.5, -52 - k * 3.2])]
const SPRUCES = [[-31, 26, 7], [-27, 21, 8.5], [-24, 27, 7.5], [-29.5, 15.5, 8], [-23.5, 13, 6.5], [-33, 11, 6]]
const SHELTERS = { west: [[-21, 53.5], [-39, 48], [-56.5, -46.3]], east: [[254, 32.5]] }
const GREEN = rgb('#1d3a2a')
const NUMBERS = { west: [['5', 5, 6.5], ['6', -50, -42]], east: [['3', 157, 1.5], ['2', 246.5, 1]] }
const PANELS = [
  [49.4, 53.3, 'white', [['H&M', 50.2, 2.3, 'red', 0.2]]],
  [47.9, 49.4, 'black', [['APOLLO', 48.45, 0.6, 'red', 0]]],
  [44.6, 47.9, 'blue', [['coop', 46.1, 1.3, 'white', 0], ['Maksimarket', 45.1, 0.55, 'white', 0]]],
  [42, 44.6, 'blue', [['JYSK', 42.7, 1.2, 'white', 0]]],
  [38.7, 42, 'red', [['Rimi', 40.1, 1.2, 'white', 0], ['HYPER', 39.3, 0.4, 'white', 0]]],
  [36.9, 38.7, 'blue', [['EURONICS', 37.4, 0.75, 'yellow', 0]]],
]

function lamp(c, s, d) {
  const { ctx, near } = c
  const [x, z] = at(s, d)
  const y = c.ground(x, z)
  ctx.metal.add(new THREE.CylinderGeometry(0.07, 0.13, 9, near ? 8 : 3, 1, true), new THREE.Matrix4().makeTranslation(x, y + 4.5, z), STEEL)
  ctx.metal.box(FRAME, s - 1.7, s + 1.7, y + 8.9, y + 9, d - 0.05, d + 0.05, STEEL, { back: true })
  for (const side of [-1, 1]) {
    const m = s + side * 1.6
    ctx.glow.poly([[m - 0.35, d - 0.14], [m + 0.35, d - 0.14], [m + 0.35, d + 0.14], [m - 0.35, d + 0.14]].map(([a, b]) => FRAME.at(a, y + 8.88, b)), [0, -1, 0], [9, 7.4, 5.2])
  }
  ctx.field.add(x, y + 8.4, z, LAMP, 100, 29)
  c.solid({ x, z, r: 0.25 })
}

/** A conifer from cones. Tall narrow shrubs have one cone. */
function conifer(c, s, d, high, wide, layers) {
  const [x, z] = at(s, d)
  const y = c.ground(x, z)
  const parts = c.near ? layers : 1
  for (let k = 0; k < parts; k++) {
    const [low, r] = [(high * k * 0.27), wide * (1 - k * 0.27)]
    const h = high * (parts > 1 ? 0.46 : 1)
    c.ctx.plaster.add(new THREE.ConeGeometry(r, h, c.near ? 7 : 4, 1, true), new THREE.Matrix4().makeTranslation(x, y + low + h / 2, z), GREEN)
    if (c.near) c.ctx.snow.add(new THREE.ConeGeometry(r * 0.52, h * 0.5, 7, 1, true), new THREE.Matrix4().makeTranslation(x, y + low + h * 0.77, z), SNOW)
  }
  c.solid({ x, z, r: Math.min(0.7, wide * 0.7) })
}

/** Glass roof on thin posts for the trolleys, which stand in one row. */
function shelter(c, s, d) {
  const { ctx, near } = c
  const y = c.ground(...at(s, d))
  const [w, l] = [1.4, 2.6]
  ctx.metal.box(FRAME, s - w, s + w, y + 2.2, y + 2.3, d - l, d + l, STEEL, { back: true, topColour: SNOW })
  for (const p of [-w, w]) ctx.pane.poly([[p, -l], [p, l]].flatMap(([a, b], i) => (i ? [2.1, 0.3] : [0.3, 2.1]).map((h) => FRAME.at(s + a, y + h, d + b))), [FRAME.r[0], 0, FRAME.r[1]], [0.5, 0.6, 0.65])
  for (const a of [-w, w]) for (const b of [-l, l]) ctx.metal.box(FRAME, s + a - 0.04, s + a + 0.04, y - 0.3, y + 2.2, d + b - 0.04, d + b + 0.04, STEEL, { back: true })
  if (near) for (let k = 0; k < 8; k++) for (const a of [-0.65, 0.65]) {
    const m = d - 2.1 + k * 0.5
    ctx.metal.box(FRAME, s + a - 0.28, s + a + 0.28, y + 0.55, y + 0.95, m - 0.04, m + 0.04, STEEL, { back: true })
    ctx.paint.box(FRAME, s + a - 0.28, s + a + 0.28, y + 0.95, y + 1, m - 0.04, m + 0.04, [0.6, 0.04, 0.05], { back: true })
  }
  c.solid({ ring: [[-w, -l], [-w, l], [w, l], [w, -l]].map(([a, b]) => at(s + a, d + b)) })
}

/** The sign post has three sides, and each one has the same boards. */
function signPost(c) {
  const { ctx } = c
  const y = Math.min(...POST.corners.map((p) => c.ground(...at(...p))))
  const sides = (corners, visit) => {
    const ring = corners.map((p) => at(...p))
    const [mx, mz] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / 3)
    ring.forEach((_, i) => {
      const e = edge(ring, i)
      const sign = (e.a[0] - mx) * e.normal[0] + (e.a[1] - mz) * e.normal[1] > 0 ? 1 : -1
      const wall = wallFrame(e.a, e.dir, e.normal.map((v) => v * sign))
      visit(wall, e.length)
    })
  }
  const plate = (builder, wall, l, y0, y1, colour, d = 0) => builder.poly([wall.at(d ? 0.15 : 0, y0, d), wall.at(d ? l - 0.15 : l, y0, d), wall.at(d ? l - 0.15 : l, y1, d), wall.at(d ? 0.15 : 0, y1, d)], [wall.n[0], 0, wall.n[1]], colour)
  sides(POST.corners, (wall, l) => {
    plate(ctx.plaster, wall, l, y - 0.4, POST.top, DARK)
    for (const [y0, y1, board, texts] of PANELS) {
      plate(ctx.glow, wall, l, y0 + 0.04, y1 - 0.04, BOARD[board], 0.05)
      for (const [text, low, height, colour, lean] of texts) name(c, wall, text, { s: l / 2, y: low, height, lean, weight: 0.2, colour: LIGHT[colour], lift: 0.08, far: height > 1 })
    }
  })
  sides(POST.cap, (wall, l) => {
    plate(ctx.plaster, wall, l, POST.top, POST.capTop, DARK)
    name(c, wall, 'Lõunakeskus', { s: l / 2, y: POST.top + 0.55, height: 0.95, width: l * 0.82, weight: 0.2, colour: LIGHT.white, far: true })
  })
  for (const [level, up, colour] of [[POST.top, -1, DARK], [POST.capTop, 1, SNOW]]) ctx.snow.poly(POST.cap.map(([s, d]) => FRAME.at(s, level, d)), [0, up, 0], colour)
  c.solid({ ring: POST.corners.map((p) => at(...p)) })
  for (const [s, d] of [[208, 47.5], [217.5, 42]]) c.light(s, d, 3, 26, 14, '#e6ecff')
}

/** Blue plate with the number of an entrance. */
function number(c, text, s, d) {
  const { ctx } = c
  const y = c.ground(...at(s, d))
  ctx.metal.box(FRAME, s - 0.06, s + 0.06, y - 0.3, y + 5.6, d - 0.06, d + 0.06, STEEL, { back: true })
  ctx.glow.box(FRAME, s - 0.8, s + 0.8, y + 4, y + 5.6, d - 0.15, d + 0.15, BOARD.blue, { back: true })
  for (const wall of [north(d + 0.15)]) name(c, wall, text, { s, y: y + 4.3, height: 1, colour: LIGHT.yellow })
  const [x, z] = at(s, d)
  c.solid({ x, z, r: 0.2 })
}

/** The yellow board and the red flags at the entry from the roundabout. */
function entry(c) {
  const { ctx } = c
  const [s, d] = [-48.6, 13]
  const y = c.ground(...at(s, d))
  for (const a of [-2.2, 2.2]) ctx.metal.box(FRAME, s + a - 0.1, s + a + 0.1, y - 0.3, y + 1.6, d - 0.1, d + 0.1, DARK, { back: true })
  ctx.glow.box(FRAME, s - 3, s + 3, y + 1.2, y + 2.6, d - 0.12, d + 0.12, BOARD.yellow, { back: true })
  name(c, north(d + 0.12), 'Lõunakeskus', { s, y: y + 1.55, height: 0.7, width: 5, weight: 0.2, colour: [0.02, 0.04, 0.3] })
  c.solid({ from: at(s - 3, d), to: at(s + 3, d), r: 0.25 })
  for (const [a, b] of [[-112, -20], [-112, -26], [-112, -32]]) {
    const low = c.ground(...at(a, b))
    ctx.metal.box(FRAME, a - 0.04, a + 0.04, low - 0.3, low + 6.5, b - 0.04, b + 0.04, STEEL, { back: true })
    for (const wall of [west(a - 0.02), east(a + 0.02)]) ctx.fabric.poly([wall.at(b + 0.05, low + 3.4), wall.at(b + 1.1, low + 3.4), wall.at(b + 1.1, low + 6.3), wall.at(b + 0.05, low + 6.3)], [wall.n[0], 0, wall.n[1]], [0.55, 0.02, 0.04])
    c.solid({ x: at(a, b)[0], z: at(a, b)[1], r: 0.15 })
  }
}

const parts = (c, side) => {
  LAMPS[side].forEach((p) => lamp(c, ...p))
  SHELTERS[side].forEach((p) => shelter(c, ...p))
  NUMBERS[side].forEach((p) => number(c, ...p))
}
export function carParkWest(c) {
  parts(c, 'west')
  THUJAS.forEach(([s, d], k) => conifer(c, s, d, 2.6 + (k % 3) * 0.4, 0.6, 1))
  SPRUCES.forEach(([s, d, high]) => conifer(c, s, d, high, high * 0.27, 3))
  entry(c)
}
export function carParkEast(c) {
  parts(c, 'east')
  signPost(c)
  for (let s = 151; s < 240; s += 7.4) conifer(c, s, -4.6, 1.5 + ((s * 7) % 5) * 0.12, 0.6, 1)
}

/** White lamps along the edges of the roofs. The photos of 2024 show such lines. */
export const roofLine = ({ ctx }, points) => ctx.bulbs.line(points.map(([s, d, y]) => FRAME.at(s, y, d)), 0.75, WARM, 0.055)
