import * as THREE from 'three'
import { benchForm } from '../city/bench.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { slope } from './classic.js'
import { block } from './gothic.js'
import { lettering } from './parts/lettering.js'
import { spot } from './playEquipment.js'

// The playground that moved from Keskpark to Uueturu park in October 2026. The places of the swings, the carousel, the
// tower and the slide are from OpenStreetMap. Its soft ground lies under the snow, see data/streets/uueturu.json. The shapes and colours are from photos of the city and of 25 December 2026.
export const ids = [14379080207]

const LIGHT_GREEN = rgb('#6fb08c')
const BLUE = rgb('#2b7cd0')
const WOOD = rgb('#a9642f')
const DARK = rgb('#23272a')
const BLACK = rgb('#17191a')
const PALE_GREEN = rgb('#8cc0a4')
const SLIDE = rgb('#58a878')
const RED = rgb('#c23a33')
const WHITE = rgb('#e3e6e6')
const SIGN = rgb('#c2481f')
const SNOW = rgb('#c9d2e0')
const BARK = rgb('#5a4635')
const CUT = rgb('#c09a68')
const BULB = [2.6, 1.8, 0.95]

const FENCES = [[[208.6, 301.2], [207.3, 303], [207, 308], [209.8, 312.3], [211.9, 315.2]], [[215.6, 318.7], [217.2, 319.7], [222.6, 318.9], [228.8, 314]]]
const POLES = [[207.9, 300.8], [214.9, 310.9], [222.4, 310.9], [228.9, 304]]
const TOWER = { at: [218.3, 316.2], angle: Math.atan2(-4.4, 7.9) }

/** Points along a polyline that are at most `step` apart. */
function walked(line, step) {
  return line.flatMap((p, i) => {
    if (!i) return [p]
    const from = line[i - 1]
    const count = Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / step)
    return Array.from({ length: count }, (_, k) => [0, 1].map((a) => from[a] + ((p[a] - from[a]) * (k + 1)) / count))
  })
}

export function build(ctx, site) {
  const near = !site.far
  const c = { ctx, near, ground: site.ground, spot: ([x, z], angle = 0) => spot(ctx, site, x, z, angle) }
  FENCES.forEach((line) => fence(c, line))
  swings(c.spot([209.2, 305.4], -1.33), [['basket', -1.35], ['seat', 1.35]])
  swings(c.spot([211.7, 312.2], 0.95), [['seat', -0.7], ['seat', 0.7]])
  tower(c.spot(TOWER.at, TOWER.angle))
  mound(c.spot([216.1, 308.1]))
  carousel(c.spot([215.2, 304.3]))
  for (const [at, angle] of [[[212.4, 308.9], 0.4], [[223.2, 307.4], 2], [[219.8, 302.2], 1.2]]) umbrella(c.spot(at, angle))
  drumPanel(c.spot([217, 313.7], 0.7))
  hoops(c.spot([211.9, 305.9], 0.6))
  for (const [at, angle] of [[[208.5, 309.4], -0.98], [[214.4, 300.7], 0.1], [[227.6, 306.6], 1.1]]) redBench(c.spot(at, angle))
  sign(c.spot([212, 318.9], 0.62))
  nature(c)
  lights(c)
}

/** White boards with an upper edge that goes up and down like a wave. */
function fence({ ctx, near, ground }, line) {
  const boards = walked(line, near ? 0.15 : 0.9)
  const high = (i) => 0.78 + 0.24 * Math.sin(i * (near ? 0.13 : 0.78))
  boards.slice(1).forEach(([x, z], i) => {
    const [px, pz] = boards[i]
    const l = Math.hypot(x - px, z - pz)
    const [r, n] = [[(x - px) / l, (z - pz) / l], [(z - pz) / l, -(x - px) / l]]
    const y = ground(x, z)
    const wide = near ? 0.1 : l
    const face = (d, sign) => ctx.paint.poly([[0, 0], [wide, 0], [wide, high(i)], [0, high(i)]].map(([s, h]) => [px + r[0] * s + n[0] * d, y + h, pz + r[1] * s + n[1] * d]), [n[0] * sign, 0, n[1] * sign], WHITE)
    face(0.02, 1)
    face(-0.02, -1)
    const cap = (points, normal) => ctx.snow.poly(points.map(([s, h, d]) => [px + r[0] * s + n[0] * d, y + high(i) + h, pz + r[1] * s + n[1] * d]), normal, SNOW)
    cap([[0, 0.035, 0.025], [wide, 0.035, 0.025], [wide, 0.035, -0.025], [0, 0.035, -0.025]], [0, 1, 0])
    for (const d of near ? [0.025, -0.025] : []) cap([[0, 0, d], [wide, 0, d], [wide, 0.035, d], [0, 0.035, d]], [n[0] * Math.sign(d), 0, n[1] * Math.sign(d)])
  })
  line.slice(1).forEach((to, i) => ctx.colliders.push({ from: line[i], to, r: 0.08, y1: ground(...to) + 2.5 }))
}

/** Wooden legs in pairs below a dark beam. A `basket` is a round net, and a `seat` is a board. */
function swings(k, seats) {
  const { ctx, near, f, bar, lay } = k
  const high = 2.6
  const half = seats[0][0] === 'basket' ? 2.7 : 1.75
  for (const s of seats[0][0] === 'basket' ? [-half, 0, half] : [-half, half]) for (const t of [-1.15, 1.15]) {
    bar(ctx.wood, [s, 0, high], [s, t, -0.1], 0.07, WOOD)
    if (near) bar(ctx.metal, [s, t * 0.1, high - 0.02], [s, t * 0.24, high - 0.5], 0.085, DARK)
    k.round(s, t, 0.12)
  }
  block(ctx.metal, f, [-half - 0.1, half + 0.1], [-0.07, 0.07], [high - 0.06, high + 0.08], DARK)
  block(ctx.snow, f, [-half - 0.1, half + 0.1], [-0.07, 0.07], [high + 0.08, high + 0.13], SNOW)
  for (const [kind, s] of seats) {
    const wide = kind === 'basket' ? 0.55 : 0.22
    if (near) for (const e of [-1, 1]) for (const t of kind === 'basket' ? [-0.38, 0.38] : [0]) bar(ctx.metal, [s + e * wide * 0.75, t, 0.5], [s + e * 0.28, 0, high], 0.012, BLACK, 3)
    if (kind === 'basket') {
      lay(ctx.fabric, new THREE.TorusGeometry(wide, 0.07, near ? 6 : 3, near ? 18 : 8).rotateX(Math.PI / 2), [s, 0, 0.5], BLACK)
      lay(ctx.fabric, new THREE.CircleGeometry(wide, near ? 18 : 8).rotateX(-Math.PI / 2), [s, 0, 0.47], DARK)
      k.round(s, 0, wide)
    } else {
      block(ctx.fabric, f, [s - wide, s + wide], [-0.11, 0.11], [0.46, 0.51], BLACK)
      k.solid(s - wide, s + wide, -0.11, 0.11)
    }
  }
}

function pyramid({ ctx, f }, s, half, y, high, colour) {
  const [a, b, d, e] = [[-half, -half], [half, -half], [half, half], [-half, half]].map(([p, t]) => f.at(s + p, t, y))
  for (const [p, q] of [[a, b], [b, d], [d, e], [e, a]]) slope(ctx.paint, [p, q, f.at(s, 0, y + high)], colour)
  slope(ctx.paint, [a, b, d, e], colour, -1)
  // The snow ends a little before the edge of the roof and is thick there.
  const [out, low] = [half * 0.93, y + high * 0.07]
  const [i, j, k, l] = [[-out, -out], [out, -out], [out, out], [-out, out]].map(([p, t]) => [s + p, t])
  for (const [p, q] of [[i, j], [j, k], [k, l], [l, i]]) {
    slope(ctx.snow, [f.at(...p, low + 0.06), f.at(...q, low + 0.06), f.at(s, 0, y + high + 0.07)], SNOW)
    ctx.snow.poly([f.at(...p, low), f.at(...q, low), f.at(...q, low + 0.06), f.at(...p, low + 0.06)], f.direction((p[0] + q[0]) / 2 - s, (p[1] + q[1]) / 2), SNOW)
  }
}

/** Two towers with roofs, bridges between them, and a high platform with a green slide that turns around its post. */
function tower(k) {
  const { ctx, near, f, bar } = k
  const [h, deck] = [0.75, 1.45]
  const stands = [{ s: 0, deck, top: 3 }, { s: 3.1, deck: 1.65, top: 3.1 }, { s: 6.2, deck: 1.9, top: 2.95 }]
  for (const { s, deck: floorAt, top } of stands) {
    for (const a of [-h, h]) for (const t of [-h, h]) k.timber(s + a, t, top, 0.075, WOOD)
    block(ctx.wood, f, [s - h, s + h], [-h, h], [floorAt - 0.1, floorAt], WOOD)
    slope(ctx.wood, [f.at(s - h, -h, floorAt - 0.1), f.at(s + h, -h, floorAt - 0.1), f.at(s + h, h, floorAt - 0.1), f.at(s - h, h, floorAt - 0.1)], WOOD, -1)
    k.solid(s - h - 0.06, s + h + 0.06, -h - 0.06, h + 0.06)
  }
  pyramid(k, 0, 0.98, 2.95, 0.75, PALE_GREEN)
  pyramid(k, 3.1, 0.98, 3.05, 0.75, DARK)
  // Panels between the posts of the towers. The last platform has red and grey ones up to its upper edge.
  for (const [s, from, to, colour] of [[0, 1.5, 2, PALE_GREEN], [3.1, 1.7, 2.2, RED], [6.2, 1.95, 2.85, rgb('#7f9aa0')]]) for (const t of [-h, h]) {
    for (const d of [-0.02, 0.02]) k.plate([[s - h + 0.08, from], [s + h - 0.08, from], [s + h - 0.08, to], [s - h + 0.08, to]], t + d, colour)
    if (near && s > 6) for (const d of [-0.03, 0.03]) k.plate([[s - 0.05, from], [s + h - 0.08, from], [s + h - 0.08, to], [s - 0.05, to]], t + d, t > 0 ? RED : PALE_GREEN)
  }
  for (const [s0, y0, s1, y1] of [[h, deck, 3.1 - h, 1.65], [3.1 + h, 1.65, 6.2 - h, 1.9]]) {
    const planks = near ? 8 : 2
    for (let i = 0; i < planks; i++) {
      const [a, b] = [i, i + (near ? 0.86 : 1)].map((v) => s0 + ((s1 - s0) * v) / planks)
      const y = y0 + ((y1 - y0) * (i + 0.5)) / planks - 0.12 * Math.sin(((i + 0.5) / planks) * Math.PI)
      block(ctx.wood, f, [a, b], [-0.45, 0.45], [y - 0.05, y], WOOD)
    }
    for (const t of [-0.5, 0.5]) for (const up of [0.4, 0.85]) bar(ctx.fabric, [s0, t, y0 + up], [s1, t, y1 + up], 0.02, up > 0.5 ? RED : BLACK, 4)
    if (near) for (const t of [-0.5, 0.5]) for (let i = 1; i < 8; i++) bar(ctx.fabric, [s0 + ((s1 - s0) * i) / 8, t, y0], [s0 + ((s1 - s0) * i) / 8, t, y0 + 0.9], 0.01, BLACK, 3)
  }
  // The last platform has no roof. On the bridges, feet wear the snow off in the middle.
  const lies = (s0, s1, t0, t1, y) => block(ctx.snow, f, [s0, s1], [t0, t1], [y, y + 0.05], SNOW)
  lies(6.2 - h, 6.2 + h, -h, h, 1.9)
  for (const t of [-h, h]) lies(6.2 - h, 6.2 + h, t - 0.05, t + 0.05, 2.85)
  for (const s of [6.2 - h, 6.2 + h]) for (const t of [-h, h]) lies(s - 0.07, s + 0.07, t - 0.07, t + 0.07, 2.95)
  for (const [s0, s1, y] of [[h, 3.1 - h, 1.46], [3.1 + h, 6.2 - h, 1.69]]) for (const side of [-1, 1]) lies(s0, s1, side * 0.35 - 0.1, side * 0.35 + 0.1, y)
  // Slanted boards with ropes lead up to the first tower.
  for (const t of [-0.55, 0.55]) bar(ctx.wood, [-h, t, deck], [-h - 1.5, t, -0.1], 0.055, WOOD)
  for (let i = 1; i < (near ? 6 : 3); i++) {
    const q = i / (near ? 6 : 3)
    bar(near && i % 2 ? ctx.fabric : ctx.wood, [-h - 1.5 * (1 - q), -0.55, deck * q], [-h - 1.5 * (1 - q), 0.55, deck * q], 0.035, near && i % 2 ? RED : WOOD, 5)
  }
  k.solid(-h - 1.55, -h, -0.65, 0.65)
  spiral(k, 6.2 + h, 1.95)
}

/** Cross-section of the slide from its middle: distance outwards and height. The outer side is higher, and both edges are rolled. */
const PIPE = [[-0.42, 0.2], [-0.39, 0.24], [-0.35, 0.1], [-0.28, 0.025], [-0.14, 0], [0.12, 0], [0.27, 0.03], [0.36, 0.13], [0.44, 0.38], [0.48, 0.34]]

/** A half pipe that goes down around a post for one turn and a quarter. */
function spiral({ ctx, near, f, bar, round }, s, top) {
  const [r, half, steps] = [0.78, 0.33, near ? 32 : 7]
  const middle = [s + 0.35, r]
  bar(ctx.metal, [...middle, -0.1], [...middle, top + 0.75], 0.06, DARK)
  const at = (i, over, up) => {
    const turn = -Math.PI / 2 - 0.3 + (i / steps) * Math.PI * 2.5
    const y = 0.22 + (top - 0.22) * (1 - i / steps)
    return f.at(middle[0] + Math.cos(turn) * (r + over), middle[1] + Math.sin(turn) * (r + over), y + up)
  }
  for (const way of near ? [1, -1] : [1]) {
    // Nobody comes close to the lower side.
    const shape = near && way > 0 ? PIPE : [PIPE[1], PIPE[4], PIPE[5], PIPE[8]]
    const pipe = new THREE.PlaneGeometry(1, 1, steps, shape.length - 1)
    const { position } = pipe.attributes
    for (let k = 0; k < shape.length; k++) for (let i = 0; i <= steps; i++) {
      // The other side of the sheet is a little below, and its corners go the other way round.
      const [over, up] = shape[way > 0 ? k : shape.length - 1 - k]
      position.setXYZ(k * (steps + 1) + i, ...at(i, over, up - (way > 0 ? 0 : 0.012)))
    }
    pipe.computeVertexNormals()
    ctx.paint.add(pipe, new THREE.Matrix4(), SLIDE)
  }
  round(...middle, r + half)
}

/** A green hill with blue holds for climbing. */
function mound({ ctx, near, lay, round }) {
  const [r, high] = [1.9, 0.95]
  lay(ctx.plaster, new THREE.SphereGeometry(1, near ? 32 : 8, near ? 8 : 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(r, high, r), [0, 0, -0.08], LIGHT_GREEN)
  // Children climb it from all sides, so the snow stays on its upper part, and its edge is uneven.
  const [around, up] = near ? [40, 6] : [10, 2]
  const snow = new THREE.SphereGeometry(1, around, up, 0, Math.PI * 2, 0, 1.2)
  const { position } = snow.attributes
  for (let i = 0; i < position.count; i++) {
    const [turn, share] = [((i % (around + 1)) / around) * Math.PI * -2, Math.floor(i / (around + 1)) / up]
    const tilt = share * (1.02 + 0.13 * Math.sin(turn * 2 + 1) + 0.07 * Math.sin(turn * 5) + 0.035 * Math.sin(turn * 11 + 2))
    // Snow is thick and round at its edge, and the edge itself goes a little into the hill.
    const lift = 1.045 + 0.008 * Math.sin(turn * 4 + share * 9) - 0.06 * share ** 8
    position.setXYZ(i, Math.cos(turn) * Math.sin(tilt) * r * lift, Math.cos(tilt) * high * lift, Math.sin(turn) * Math.sin(tilt) * r * lift)
  }
  // The two ends of the ring meet, and their normals have to be the same.
  snow.computeVertexNormals()
  const { normal } = snow.attributes
  for (let k = 0; k <= up; k++) {
    const [a, b] = [k * (around + 1), k * (around + 1) + around]
    const n = new THREE.Vector3().fromBufferAttribute(normal, a).add(new THREE.Vector3().fromBufferAttribute(normal, b)).normalize()
    for (const end of [a, b]) normal.setXYZ(end, ...n)
  }
  lay(ctx.snow, snow, [0, 0, -0.08], SNOW)
  const random = rng(5)
  // Flat grips to climb on.
  for (let i = 0; i < 9 && near; i++) {
    const [turn, tilt] = [i * 0.7, random.range(0.7, 1.35)]
    const out = new THREE.Vector3(Math.cos(turn) * Math.sin(tilt) / r, Math.cos(tilt) / high, Math.sin(turn) * Math.sin(tilt) / r).normalize()
    const grip = new THREE.SphereGeometry(0.13, 14, 8).scale(1, 0.55, 0.75).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out))
    lay(ctx.paint, grip, [Math.cos(turn) * Math.sin(tilt) * r, Math.sin(turn) * Math.sin(tilt) * r, Math.cos(tilt) * high - 0.08], BLUE)
  }
  round(0, 0, r * 0.8)
}

/** A bowl that turns, with a round rail. */
function carousel({ ctx, near, lay, bar, round }) {
  const n = near ? 20 : 8
  lay(ctx.paint, new THREE.CylinderGeometry(0.95, 0.55, 0.38, n, 1, true), [0, 0, 0.3], PALE_GREEN)
  lay(ctx.metal, new THREE.TorusGeometry(0.95, 0.035, 4, n).rotateX(Math.PI / 2), [0, 0, 0.5], DARK)
  lay(ctx.snow, new THREE.CircleGeometry(0.85, n).rotateX(-Math.PI / 2), [0, 0, 0.36], SNOW)
  bar(ctx.metal, [0, 0, 0], [0, 0, 0.8], 0.04, DARK)
  if (near) lay(ctx.metal, new THREE.TorusGeometry(0.2, 0.025, 4, 12).rotateX(Math.PI / 2), [0, 0, 0.8], DARK)
  round(0, 0, 1)
}

/** A black post whose branches carry round roofs in green, white and red. */
function umbrella({ ctx, near, f, bar, lay, round }) {
  bar(ctx.metal, [0, 0, -0.1], [0, 0, 2.9], 0.055, BLACK)
  for (const [turn, reach, y, colour] of [[0, 0.62, 2.75, PALE_GREEN], [2.2, 0.66, 2.5, WHITE], [4.3, 0.6, 3, RED]]) {
    const [s, t] = [Math.cos(turn) * reach, Math.sin(turn) * reach]
    bar(ctx.metal, [0, 0, y - 0.6], [s, t, y], 0.035, BLACK, 4)
    lay(ctx.paint, new THREE.CylinderGeometry(0.58, 0.58, 0.05, near ? 18 : 8), [s, t, y + 0.03], colour)
    lay(ctx.snow, new THREE.CylinderGeometry(0.5, 0.56, 0.06, near ? 18 : 8), [s, t, y + 0.085], SNOW)
  }
  round(0, 0, 0.12)
}

/** A green plate with a round toy between two wooden posts. */
function drumPanel(k) {
  const { ctx, near, lay } = k
  for (const s of [-0.5, 0.5]) k.post(ctx.wood, s, 0, 1.35, 0.06, WOOD)
  for (const t of [-0.03, 0.03]) k.plate([[-0.45, 0.35], [0.45, 0.35], [0.45, 1.25], [-0.45, 1.25]], t, rgb('#2f7f6b'))
  if (near) for (const t of [-0.05, 0.05]) lay(ctx.paint, new THREE.TorusGeometry(0.26, 0.05, 4, 16), [0, t, 0.8], PALE_GREEN)
  block(ctx.snow, k.f, [-0.57, 0.57], [-0.06, 0.06], [1.35, 1.39], SNOW)
  k.solid(-0.56, 0.56, -0.08, 0.08)
}

function hoops({ ctx, near, lay, round }) {
  for (const [s, r] of [[-0.9, 0.42], [0, 0.55], [0.9, 0.42]]) {
    lay(ctx.paint, new THREE.TorusGeometry(r, 0.035, near ? 6 : 3, near ? 14 : 6, Math.PI).rotateY(Math.PI / 2), [s, 0, 0], WHITE)
    for (const t of [-r, r]) round(s, t, 0.06)
  }
}

function redBench(k) {
  const { ctx, near, f } = k
  const red = rgb('#8f3527')
  if (near) benchForm(ctx, { at: (s, y, d) => f.at(s, d, y) }, red)
  else {
    block(ctx.wood, f, [-0.95, 0.95], [-0.24, 0.24], [0.42, 0.46], red)
    block(ctx.wood, f, [-0.95, 0.95], [-0.29, -0.25], [0.55, 0.84], red)
    block(ctx.snow, f, [-0.94, 0.94], [-0.24, 0.23], [0.46, 0.52], SNOW)
  }
  k.solid(-0.95, 0.95, -0.3, 0.25)
}

/** The orange board at the entrance. */
function sign(k) {
  const { ctx, near, f } = k
  for (const s of [-0.75, 0.75]) k.post(ctx.metal, s, 0, 0.6, 0.05, SIGN)
  block(ctx.paint, f, [-1, 1], [-0.06, 0.06], [0.5, 1.35], SIGN)
  block(ctx.snow, f, [-1, 1], [-0.06, 0.06], [1.35, 1.39], SNOW)
  for (const wall of near ? [f.south(-0.06), f.north(0.06)] : []) lettering(ctx.paint, wall, 'MÄNGUVÄLJAK', { s: 0, y: 1, height: 0.17, width: 1.5, d: 0, depth: 0.008, colour: WHITE, sides: false })
  k.solid(-1, 1, -0.08, 0.08)
}

/** Logs, stumps and a wooden channel below the trees. */
function nature(c) {
  const { ctx, near } = c
  const wood = near ? 9 : 5
  for (const [at, angle, long, r] of [[[230, 316.4], 0.3, 1.7, 0.25], [[227.8, 318.6], 1.5, 1.3, 0.2]]) {
    const k = c.spot(at, angle)
    k.bar(ctx.wood, [-long, 0, r * 0.8], [long, 0, r * 0.8], r, BARK, wood)
    for (const s of near ? [-1, 1] : []) k.lay(ctx.wood, new THREE.CircleGeometry(r, wood).rotateY((s * Math.PI) / 2), [s * long, 0, r * 0.8], CUT)
    block(ctx.snow, k.f, [-long * 0.95, long * 0.95], [-r * 0.45, r * 0.45], [r * 1.7, r * 1.82], SNOW)
    k.solid(-long, long, -r, r)
  }
  for (const [x, z, high] of [[231.6, 314.2, 0.35], [232.4, 313.3, 0.25], [226, 317, 0.3]]) {
    const k = c.spot([x, z])
    k.lay(ctx.wood, new THREE.CylinderGeometry(0.24, 0.27, high, wood), [0, 0, high / 2], BARK)
    k.lay(ctx.snow, new THREE.CylinderGeometry(0.21, 0.24, 0.06, wood), [0, 0, high + 0.03], SNOW)
    k.round(0, 0, 0.26)
  }
  const channel = c.spot([229.4, 315.2], 0.9)
  if (near) for (const t of [-0.16, 0.16]) channel.bar(ctx.wood, [-1, t, 0.55], [1.2, t, 0.2], 0.07, CUT, 5)
}

/** Tall black posts with strings of small lights between them. */
function lights(c) {
  const tops = POLES.map((at) => {
    const k = c.spot(at)
    k.bar(c.ctx.metal, [0, 0, -0.1], [0, 0, 6.6], 0.065, BLACK)
    k.round(0, 0, 0.12)
    c.ctx.field.add(...k.f.at(0, 0, 5), '#ffe0b4', 40, 21)
    return k.f.at(0, 0, 6.5)
  })
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0]]) {
    const [a, b] = [tops[i], tops[j]]
    const wire = Array.from({ length: 9 }, (_, n) => [0, 1, 2].map((v) => a[v] + ((b[v] - a[v]) * n) / 8 - (v === 1 ? 3.2 * (n / 8) * (1 - n / 8) : 0)))
    c.ctx.bulbs.line(wire, 0.45, BULB, 0.05)
  }
}
