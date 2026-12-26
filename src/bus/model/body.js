import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { BUS, DOORS, FRONT, HALF_DOOR, REAR } from '../size.js'
import { KIND, MOVE } from './Shape.js'
import { LABELS, STRIPS, labelUv, stripAt, stripUv } from './prints.js'
import { SHEET } from './sheet.js'

const RED = rgb('#de2f1f')
const WHITE = rgb('#dcdedf')
const BLACK = rgb('#0d0e10')
const TRIM = rgb('#1a1c1f')
const SLAT = rgb('#34373c')
const TYRE = rgb('#131313')
const STEEL = rgb('#b4b7ba')
const SILVER = rgb('#9da1a5')
const GREEN = rgb('#3f9b2f')
const BLUE = rgb('#1f3fa0')
const PLATE = rgb('#eceef0')
const AMBER = rgb('#c96a12')
const DARK_RED = rgb('#5a0a0a')
const YELLOW = rgb('#d9a514')

const HALF = BUS.width / 2
/** Heights of the outside: skirt, red panels, glass, display and roof. */
export const LEVEL = { low: 0.32, red: 1, sill: 1.08, glass: 2.32, black: 2.74, roof: 3.02 }
const AXLES = [-BUS.wheelbase / 2, BUS.wheelbase / 2]
const [WHEEL, ARCH] = [0.48, 0.58]
const TURN = Math.PI * 2
/** The side walls start behind the round corners. */
export const SIDE = [FRONT + 0.34, REAR - 0.12]
export const OPENINGS = DOORS.map((d) => [d - HALF_DOOR, d + HALF_DOOR])

/** Edges of the glass between pillars, for the right and for the left side. */
export const PANES = {
  1: [[-4.02, -2.62], [-2.54, -1.42], [-1.34, -0.35], [1.05, 2.42], [2.5, 3.85]],
  '-1': [[-5.28, -4.05], [-3.95, -2.62], [-2.54, -1.15], [-1.07, 0.35], [0.43, 1.85], [1.93, 3.35], [3.43, 4.85]],
}

/** Depth of the front at a place: round corners, a small bow, and glass that leans back. */
function front(x, y) {
  const r = 0.2
  const over = Math.max(0, Math.abs(x) - (HALF - r))
  return FRONT + 0.07 * (x / HALF) ** 2 + r - Math.sqrt(Math.max(0, r * r - over * over)) + 0.035 * Math.max(0, y - 1) + 0.05 * Math.max(0, 0.6 - y)
}
const back = (x) => REAR - (0.1 - Math.sqrt(Math.max(0, 0.01 - Math.max(0, Math.abs(x) - (HALF - 0.1)) ** 2)))
const steps = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n)
const CORNER = [0, 0.05, 0.1, 0.14, 0.17, 0.19, 0.2].map((v) => HALF - 0.2 + v)
const ACROSS = [...CORNER.toReversed().map((v) => -v), -0.96, -0.72, -0.4, 0, 0.4, 0.72, 0.96, ...CORNER]

export function addBody(solid, glass, { near }) {
  addFront(solid, glass)
  addRear(solid)
  for (const side of [1, -1]) addSide(solid, glass, side, near)
  addDoors(solid, glass, near)
  addRoof(solid)
  addWheels(solid, near)
}

/** A label from the sheet on the front or the rear. `at(x, y)` is the surface, and `flip` is -1 for the front, where x runs to the left. */
function label(solid, at, [x0, x1], [y0, y1], colour, { x, y, w, h }, out) {
  const [[u0, v0], [u1], [, v1]] = labelUv({ x, y, w, h })
  const flip = out.z < 0
  const n = 3
  solid.as({ kind: KIND.print }, () => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n]
      const [xa, xb] = [a, b].map((t) => x0 + (x1 - x0) * t)
      const [ua, ub] = [a, b].map((t) => (flip ? u1 + (u0 - u1) * t : u0 + (u1 - u0) * t))
      solid.poly([at(xa, y0), at(xb, y0), at(xb, y1), at(xa, y1)], out.toArray(), colour, [[ua, v0], [ub, v0], [ub, v1], [ua, v1]])
    }
  })
}

function addFront(solid, glass) {
  const out = new THREE.Vector3(0, 0, -1)
  const at = (lift) => (x, y) => [x, y, front(x, y) - lift]
  // The windscreen goes around the corners and up over the display.
  const isGlass = (y) => y > 1.04 && y < LEVEL.black - 0.03
  solid.sheet(ACROSS, [LEVEL.low, 0.42, 0.5, 0.62, 0.9, LEVEL.red, 1.04], at(0), (x, y) => (y > LEVEL.red ? BLACK : y < 0.36 ? TRIM : RED), out)
  solid.sheet(ACROSS, [LEVEL.black - 0.03, LEVEL.black], at(0), () => BLACK, out)
  solid.sheet(ACROSS, [2.3, 2.5, LEVEL.black - 0.03], at(-0.06), () => BLACK, out)
  glass.sheet(ACROSS, [1.04, 1.45, 1.85, 2.3, LEVEL.black - 0.03], at(0), (x, y) => (isGlass(y) ? [1, 1, 1] : null), out)
  // The white panel becomes narrower to the bottom, and goes on as a white edge under the red corners.
  const half = (y) => (y > 0.5 ? 0.6 + 0.33 * ((y - 0.5) / 0.48) ** 0.8 : 0.6 + 0.12 * ((0.5 - y) / 0.12))
  solid.sheet([-1, -0.85, -0.5, 0, 0.5, 0.85, 1], [0.38, 0.44, 0.5, 0.6, 0.72, 0.86, 0.985], (u, y) => [u * half(y), y, front(u * half(y), y) - 0.012], () => WHITE, out)
  solid.sheet([-0.6, 0, 0.6], [0.5, 0.512], at(0.014), () => TRIM, out)
  label(solid, at(0.016), [-0.24, 0.24], [0.64, 0.73], WHITE, LABELS.maker, out)
  label(solid, at(0.016), [0.36, 0.68], [0.8, 0.95], WHITE, LABELS.operator, out)
  label(solid, at(0.018), [-0.26, 0.22], [0.525, 0.625], PLATE, LABELS.plate, out)
  solid.sheet([0.22, 0.26], [0.525, 0.625], at(0.018), () => BLUE, out)
  for (const side of [-1, 1]) {
    // A dark lamp unit that rises to the outside, with two round lamps.
    const unit = (s, t) => [side * (0.7 + 0.43 * s), 0.6 + 0.15 * s + t * (0.17 - 0.06 * s)]
    const surface = (lift) => (s, t) => [unit(s, t)[0], unit(s, t)[1], front(...unit(s, t)) - lift]
    solid.sheet([0, 0.2, 0.4, 0.6, 0.8, 1], [0, 1], surface(0.012), () => TRIM, out)
    solid.sheet([0.05, 0.4, 0.7, 0.95], [0.86, 0.96], surface(0.016), () => STEEL, out)
    for (const [s, power] of [[0.32, 0.7], [0.62, 1]]) {
      const [cx, cy] = unit(s, 0.44)
      const ring = (r, lift) => steps(0, TURN, 12).slice(1).map((a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, front(cx + Math.cos(a) * r, cy) - lift])
      solid.poly(ring(0.056, 0.016), [0, 0, -1], STEEL)
      solid.as({ kind: KIND.head }, () => solid.poly(ring(0.043, 0.02), [0, 0, -1], [power, power, power]))
    }
    solid.poly([[side * 0.8, 0.42, 0], [side * 0.9, 0.42, 0], [side * 0.9, 0.48, 0], [side * 0.8, 0.48, 0]].map(([x, y]) => [x, y, front(x, y) - 0.008]), [0, 0, -1], TRIM)
    // Mirrors on arms, and wipers.
    solid.bar([[side * 1.18, 2.5, FRONT + 0.16], [side * 1.36, 2.52, FRONT - 0.2], [side * 1.38, 2.3, FRONT - 0.22]], 0.02, BLACK, 5)
    solid.block([side * 1.38 - 0.11, side * 1.38 + 0.11], [1.84, 2.32], [FRONT - 0.29, FRONT - 0.17], BLACK)
    solid.bar([[side * 0.1, 1.07, FRONT - 0.02], [side * 0.55, 1.13, FRONT - 0.02], [side * 0.98, 1.09, FRONT + 0.03]], 0.014, BLACK, 4)
  }
  display(solid, [-0.98, 0.98], [2.39, 2.68], FRONT + 0.095, [0, 0, -1])
}

/** A display with letters from the sheet. `to` is the share of the row that is shown. */
export function display(shape, [x0, x1], [y0, y1], z, n, to = 1, kind = KIND.sign) {
  shape.as({ kind }, () => {
    const flip = n[2] < 0
    shape.poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], n, [1, 1, 1], flip ? [[to, 0], [0, 0], [0, 1], [to, 1]] : [[0, 0], [to, 0], [to, 1], [0, 1]])
  })
}

function addRear(solid) {
  const out = new THREE.Vector3(0, 0, 1)
  const xs = [-HALF, -1.245, -1.2, -1.02, -0.94, 0, 0.94, 1.02, 1.2, 1.245, HALF]
  // White pillars come down from the roof beside the engine cover, and stand on red corners.
  const look = (x, y) => (y < 0.38 ? TRIM : Math.abs(x) > 0.94 ? (y < 1.2 ? RED : WHITE) : y < 1.8 ? RED : y < 2.66 ? BLACK : WHITE)
  const at = (lift) => (x, y) => [x, y, back(x) + lift]
  solid.sheet(xs, [LEVEL.low, 0.38, 0.6, 1.2, 1.8, 2.66, LEVEL.black], at(0), look, out)
  solid.block([-0.92, 0.92], [0.585, 0.6], [REAR - 0.01, REAR + 0.004], TRIM, '-z')
  solid.block([-0.7, 0.7], [1.6, 1.74], [REAR - 0.01, REAR + 0.012], BLACK, '-z')
  solid.block([-0.8, 0.8], [2.1, 2.56], [REAR - 0.01, REAR + 0.01], TRIM, '-z')
  display(solid, [-0.24, 0.24], [2.2, 2.44], REAR + 0.014, [0, 0, 1], SHEET.number)
  rounded(solid, [-0.42, 0.42], [1.2, 1.38], (x, y) => [x, y, REAR + 0.008], out, GREEN, LABELS.gas)
  label(solid, (x, y) => [x, y, REAR + 0.012], [-0.24, 0.24], [0.72, 0.82], PLATE, LABELS.plate, out)
  solid.poly([[-0.28, 0.72, REAR + 0.012], [-0.24, 0.72, REAR + 0.012], [-0.24, 0.82, REAR + 0.012], [-0.28, 0.82, REAR + 0.012]], [0, 0, 1], BLUE)
  const round = (x, y, r, lift) => steps(0, TURN, 14).slice(1).map((a) => [x + Math.cos(a) * r, y + Math.sin(a) * r, REAR + lift])
  const lamp = (x, y, r, kind, colour) => {
    solid.poly(round(x, y, r + 0.014, 0.022), [0, 0, 1], TRIM)
    solid.as({ kind }, () => solid.poly(round(x, y, r, 0.026), [0, 0, 1], colour))
  }
  for (const side of [-1, 1]) {
    const x = side * 1.08
    solid.slab([[REAR - 0.03, 0.62], [REAR - 0.03, 1.48], [REAR + 0.004, 1.48], [REAR + 0.02, 1.42], [REAR + 0.02, 0.62]], [x - 0.1, x + 0.1], SILVER)
    lamp(x, 1.33, 0.07, KIND.paint, AMBER)
    lamp(x, 1.13, 0.07, KIND.tail, [1, 0.012, 0.006])
    lamp(x, 0.93, 0.07, KIND.paint, STEEL)
    lamp(x, 0.73, 0.07, KIND.paint, DARK_RED)
    lamp(side * 1.1, 2.56, 0.038, KIND.tail, [1, 0.012, 0.006])
    // The vent in the white pillar leans with the window.
    for (let i = 0; i < 9; i++) {
      const [y, s] = [1.72 + i * 0.045, side * (1.05 + i * 0.008)]
      solid.block([s - 0.07, s + 0.07], [y, y + 0.022], [REAR - 0.005, REAR + 0.004], TRIM, '-z')
    }
  }
}

/** A label with round ends. */
function rounded(solid, [x0, x1], [y0, y1], at, out, colour, { x, y, w, h }) {
  const r = (y1 - y0) / 2
  const flip = out.x > 0 || out.z < 0 ? 1 : 0
  const points = [...steps(-Math.PI / 2, Math.PI / 2, 6).map((a) => [x1 - r + Math.cos(a) * r, y0 + r + Math.sin(a) * r]), ...steps(Math.PI / 2, Math.PI * 1.5, 6).map((a) => [x0 + r + Math.cos(a) * r, y0 + r + Math.sin(a) * r])]
  const uvs = points.map(([px, py]) => {
    const t = (px - x0) / (x1 - x0)
    return [(x + w * (flip ? 1 - t : t)) / SHEET.width, 1 - (y + h * (1 - (py - y0) / (y1 - y0))) / SHEET.height]
  })
  solid.as({ kind: KIND.print }, () => solid.poly(points.map((p) => at(...p)), out.toArray(), colour, uvs))
}

/** Cuts the length of the bus at the doors. */
function between(side) {
  const cuts = side > 0 ? OPENINGS : []
  const out = []
  let from = SIDE[0]
  for (const [a, b] of cuts) {
    if (a > from + 0.01) out.push([from, a])
    from = b
  }
  out.push([from, SIDE[1]])
  return out
}

function addSide(solid, glass, side, near) {
  const x = side * HALF
  const n = [side, 0, 0]
  const wall = (z0, z1, y0, y1, colour) => z1 > z0 && solid.poly([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], n, colour)
  for (const [from, to] of between(side)) {
    // The red skirt has round openings for the wheels.
    const cuts = [from, to, ...STRIPS.filter((s) => s.side === side && s.from > from && s.from < to).map((s) => s.from)]
    for (const a of AXLES) if (a > from && a < to) for (const s of steps(-ARCH, ARCH, near ? 12 : 4)) cuts.push(a + s)
    cuts.sort((p, q) => p - q)
    const low = (z) => Math.max(LEVEL.low, ...AXLES.map((a) => (Math.abs(z - a) < ARCH - 1e-6 ? WHEEL + Math.sqrt(ARCH ** 2 - (z - a) ** 2) * 0.92 : 0)))
    for (let i = 1; i < cuts.length; i++) {
      const [a, b] = [cuts[i - 1], cuts[i]]
      if (b - a < 1e-6) continue
      const corners = [[low(a), a], [low(b), b], [LEVEL.red, b], [LEVEL.red, a]]
      const strip = stripAt(side, (a + b) / 2)
      solid.as({ kind: strip ? KIND.print : KIND.paint }, () => solid.poly(corners.map(([y, z]) => [x, y, z]), n, RED, strip && corners.map(([y, z]) => stripUv(strip, z, y))))
    }
    // A black edge around the wheels.
    for (const axle of AXLES) if (axle > from && axle < to) {
      const rim = (r) => [[axle - r, LEVEL.low], ...steps(Math.PI, 0, near ? 12 : 5).map((t) => [axle + Math.cos(t) * r, WHEEL + Math.sin(t) * r * 0.92]), [axle + r, LEVEL.low]]
      const [inner, outer] = [rim(ARCH - 0.01), rim(ARCH + 0.07)]
      for (let i = 1; i < inner.length; i++) solid.poly([inner[i - 1], inner[i], outer[i], outer[i - 1]].map(([z, y]) => [x + side * 0.006, y, z]), n, BLACK)
    }
    wall(from, to, LEVEL.red, LEVEL.sill, BLACK)
    let at = from
    for (const [a, b] of PANES[side]) {
      if (a < from || b > to) continue
      wall(at, a, LEVEL.sill, LEVEL.glass, BLACK)
      glass.poly([[x - side * 0.004, LEVEL.sill, a], [x - side * 0.004, LEVEL.sill, b], [x - side * 0.004, LEVEL.glass, b], [x - side * 0.004, LEVEL.glass, a]], n, [1, 1, 1])
      if (near && b - a > 1.2) solid.block([x - 0.012, x + 0.008], [2.13, 2.155], [a, b], BLACK)
      at = b
    }
    wall(at, to, LEVEL.sill, LEVEL.glass, BLACK)
  }
  wall(SIDE[0], SIDE[1], LEVEL.glass, LEVEL.black, BLACK)
  // Slats for the air of the engine, in the black panel behind the last door.
  if (near) for (let y = 1.38; y < 2.5; y += 0.062) solid.slab([[5.3, y], [5.3, y + 0.03], [6.08, y + 0.03], [6.08, y]], side > 0 ? [x - 0.01, x + 0.018] : [x - 0.018, x + 0.01], SLAT)
  // The name of the operator on a dark field under the first window.
  const [m0, m1] = side > 0 ? [-3.98, -2.66] : [-3.9, -2.66]
  wall(m0, m1, LEVEL.sill, 1.42, BLACK)
  const [[u0, v0], [u1], [, v1]] = labelUv(LABELS.operator)
  const mark = [[x + side * 0.004, 1.12, -3.6], [x + side * 0.004, 1.12, -3], [x + side * 0.004, 1.4, -3], [x + side * 0.004, 1.4, -3.6]]
  solid.as({ kind: KIND.print }, () => solid.poly(mark, n, BLACK, side > 0 ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]))
  // The small display in the first window behind the front door, and one on the left side.
  const z = side > 0 ? -3.95 : -3.88
  const flat = [[x - side * 0.02, 2.02, z], [x - side * 0.02, 2.02, z + 1.2], [x - side * 0.02, 2.2, z + 1.2], [x - side * 0.02, 2.2, z]]
  solid.as({ kind: KIND.sign }, () => solid.poly(flat, n, [1, 1, 1], side > 0 ? [[1, 0], [0, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0], [1, 1], [0, 1]]))
  if (near) solid.as({ kind: KIND.blinker }, () => [-3.9, -0.4 - side * 0.3, 3.75].forEach((s) => solid.block([x - 0.01, x + 0.01], [0.86, 0.9], [s, s + 0.09], AMBER)))
}

function addDoors(solid, glass, near) {
  const [y0, y1] = [LEVEL.low + 0.04, LEVEL.glass]
  for (const [from, to] of OPENINGS) {
    const middle = (from + to) / 2
    solid.poly([[HALF, LEVEL.low - 0.02, from], [HALF, LEVEL.low - 0.02, to], [HALF, y0, to], [HALF, y0, from]], [1, 0, 0], STEEL)
    for (const [leaf, a, b] of [[-1, from, middle], [1, middle, to]]) {
      const move = [MOVE.door, leaf < 0 ? from : to, leaf]
      const x = HALF - 0.015
      solid.as({ move }, () => {
        const frame = 0.055
        const bars = [[a, a + frame, y0, y1], [b - frame, b, y0, y1], [a + frame, b - frame, y0, y0 + 0.1], [a + frame, b - frame, y1 - frame, y1]]
        for (const [z0, z1, low, high] of bars) solid.block([x - 0.03, x], [low, high], [z0, z1], BLACK)
        if (near) addDoorBow(solid, x - 0.03, leaf < 0 ? from : to, middle, -leaf)
      })
      glass.as({ move }, () => glass.poly([[x - 0.012, y0, a], [x - 0.012, y0, b], [x - 0.012, y1, b], [x - 0.012, y1, a]], [1, 0, 0], [1, 1, 1]))
    }
  }
}

/** The yellow handle inside a leaf: from a dark plate at the hinge it goes in a bow down to the middle of the door. `way` is 1 or -1 along the bus. */
function addDoorBow(solid, x, hinge, middle, way) {
  const at = (along, y, off) => [x - off, y, hinge + way * along]
  const wide = Math.abs(middle - hinge)
  solid.block([x - 0.02, x], [1.26, 1.44], [hinge + way * 0.09 - 0.065, hinge + way * 0.09 + 0.065], BLACK)
  const bow = steps(0, Math.PI / 2, 5).map((a) => at(0.2 + (wide - 0.29) * Math.sin(a), 1.02 + 0.35 * Math.cos(a), 0.06))
  solid.bar([at(0.09, 1.37, 0.01), at(0.12, 1.37, 0.06), ...bow, at(wide - 0.09, 0.86, 0.06), at(wide - 0.06, 0.84, 0.01)], 0.014, YELLOW)
}

/** A cover on the roof: its side view, and its half width at each height. */
function hull(solid, profile, half, colour) {
  for (const side of [-1, 1]) solid.poly(profile.map(([z, y]) => [side * half(y), y, z]), new THREE.Vector3(side, 0.3, 0).normalize().toArray(), colour)
  for (let i = 1; i < profile.length; i++) {
    const [[az, ay], [bz, by]] = [profile[i - 1], profile[i]]
    const size = Math.hypot(bz - az, by - ay)
    solid.poly([[-half(ay), ay, az], [half(ay), ay, az], [half(by), by, bz], [-half(by), by, bz]], [0, (bz - az) / size, -(by - ay) / size], colour)
  }
}

/** Height of the roof across the bus. */
const crown = (x) => LEVEL.roof - 0.28 * Math.abs(x / HALF) ** 5
function addRoof(solid) {
  const up = new THREE.Vector3(0, 1, 0)
  const xs = [-1.275, -1.22, -1.1, -0.9, 0, 0.9, 1.1, 1.22, 1.275]
  const [z0, z1] = [FRONT + 0.75, REAR - 0.3]
  const roof = (x, z) => {
    const bend = z < z0 ? ((z0 - z) / 0.75) ** 2 : z > z1 ? ((z - z1) / 0.3) ** 2 : 0
    const top = crown(x)
    const edge = z < z0 ? Math.max(front(x, LEVEL.black), z) : Math.min(z, back(x))
    return [x, top - (top - LEVEL.black) * Math.min(1, bend), edge]
  }
  const zs = [...steps(FRONT, z0, 5), ...steps(z0, z1, 2).slice(1), ...steps(z1, REAR, 3).slice(1)]
  solid.as({ kind: KIND.snow }, () => {
    solid.sheet(xs, zs, roof, () => WHITE, up)
    hull(solid, [[-5.05, 2.86], [-4.2, 3.33], [-1.15, 3.33], [-0.3, 2.86]], (y) => 1.2 - 0.3 * (y - 2.86), WHITE)
    hull(solid, [[-0.42, 2.9], [-0.2, 3.12], [3.7, 3.12], [3.9, 2.9]], (y) => 1.05 - 0.4 * (y - 2.9), WHITE)
    hull(solid, [[3.95, 2.9], [4.15, 3.2], [5.9, 3.2], [6.05, 2.9]], (y) => 1.12 - 0.3 * (y - 2.9), WHITE)
  })
  // The dark panel on the cover of the gas tanks, with its green label.
  for (const side of [-1, 1]) {
    const on = (lift) => (z, y) => [side * (1.2 - 0.3 * (y - 2.86) + lift), y, z]
    const out = new THREE.Vector3(side, 0.3, 0).normalize()
    solid.poly([[-4.55, 2.92], [-0.75, 2.92], [-1.28, 3.24], [-4, 3.24]].map((p) => on(0.006)(...p)), out.toArray(), BLACK)
    rounded(solid, [-3.05, -1.95], [2.98, 3.25], on(0.014), out, GREEN, LABELS.gas)
  }
  solid.poly([[-HALF, 0.3, SIDE[0]], [HALF, 0.3, SIDE[0]], [HALF, 0.3, SIDE[1]], [-HALF, 0.3, SIDE[1]]], [0, -1, 0], TYRE)
}

function addWheels(solid, near) {
  const sides = near ? 20 : 10
  for (const z of AXLES) for (const side of [-1, 1]) {
    const [x0, x1] = [side * 0.94, side * 1.235]
    // The dark lining of the arch hides the inside of the bus.
    solid.as({ kind: KIND.dark }, () => {
      const bow = steps(Math.PI, 0, near ? 10 : 4).map((a) => [z + Math.cos(a) * ARCH, WHEEL + Math.sin(a) * ARCH * 0.92])
      const ring = [[z - ARCH, 0.3], ...bow, [z + ARCH, 0.3]]
      for (let i = 1; i < ring.length; i++) {
        const [[az, ay], [bz, by]] = [ring[i - 1], ring[i]]
        const m = Math.hypot((az + bz) / 2 - z, (ay + by) / 2 - WHEEL)
        solid.poly([[side * 0.8, ay, az], [side * HALF, ay, az], [side * HALF, by, bz], [side * 0.8, by, bz]], [0, -((ay + by) / 2 - WHEEL) / m, -((az + bz) / 2 - z) / m], TYRE)
      }
      solid.poly(ring.map(([rz, ry]) => [side * 0.8, ry, rz]), [side, 0, 0], TYRE)
    })
    solid.as({ move: [MOVE.wheel, z, side] }, () => {
      const turn = new THREE.Matrix4().makeRotationZ(Math.PI / 2)
      const disc = (x, r0, r1, colour) => {
        for (let i = 0; i < sides; i++) {
          const [a, b] = [i, i + 1].map((k) => (k / sides) * Math.PI * 2)
          const p = (r, t) => [x, WHEEL + Math.sin(t) * r, z + Math.cos(t) * r]
          solid.poly(r0 ? [p(r0, a), p(r1, a), p(r1, b), p(r0, b)] : [p(0, 0), p(r1, a), p(r1, b)], [side, 0, 0], colour)
        }
      }
      solid.add(new THREE.CylinderGeometry(WHEEL, WHEEL, Math.abs(x1 - x0), sides, 1, true), turn.clone().setPosition((x0 + x1) / 2, WHEEL, z), TYRE)
      disc(x1, 0.3, WHEEL, TYRE)
      disc(x1 - side * 0.02, 0.12, 0.3, STEEL)
      disc(x1 + side * 0.012, 0, 0.13, SILVER)
      if (near) for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2
        const [y, w] = [WHEEL + Math.sin(a) * 0.2, z + Math.cos(a) * 0.2]
        solid.block([Math.min(x1, x1 + side * 0.012), Math.max(x1, x1 + side * 0.012)], [y - 0.017, y + 0.017], [w - 0.017, w + 0.017], TRIM)
      }
    })
  }
}
