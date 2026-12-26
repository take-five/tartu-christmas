import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { Skin, along } from './loft.js'
import { KIND, wheelMove } from './kinds.js'

const TRIM = rgb('#17191b')
const GRILLE = rgb('#0c0d0e')
const TYRE = rgb('#141414')
const RIM = rgb('#8d9195')
const CHROME = rgb('#b9bdc1')
const SEAT = rgb('#24262a')
const CLOTH = rgb('#2b3442')
const SKIN = rgb('#8a6350')
const PLATE = rgb('#e6e8ea')
const AMBER = rgb('#b8590e')
const RED = rgb('#7c0a0a')
const LAMP = rgb('#d8dce0')
const WHITE = [1, 1, 1]

const clamp = (v) => Math.max(0, Math.min(1, v))
const mix = (a, b, t) => a + (b - a) * t
const steps = (from, to, n) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n)
/** Rows of a cross section: 0 the middle of the roof, 3 its edge, 4 and 5 the edges of the side windows, and 9 the sill. */
const ROWS = { near: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], mid: [0, 2, 3, 5, 7, 9], far: [0, 3, 5, 9] }

/** The curved outside of a car. */
export class Outside {
  constructor(type) {
    this.type = type
    this.half = type.width / 2
    this.axles = [-type.wheelbase / 2, type.wheelbase / 2]
  }

  /** The lower edge of the body: the sill, and round openings for the wheels. */
  low(z) {
    const { sill, wheel, arch } = this.type
    return Math.max(sill, ...this.axles.map((a) => (Math.abs(z - a) < arch ? wheel + Math.sqrt(arch ** 2 - (z - a) ** 2) : 0)))
  }

  /** The body becomes narrow at both ends. */
  wide(z) {
    const { nose, tail } = this.type
    const [a, b] = [clamp((nose + 0.8 - z) / 0.8), clamp((z - tail + 0.7) / 0.7)]
    return this.half * (1 - 0.07 * a * a - 0.05 * b * b)
  }

  /** Bends the front and the rear, so that the corners are round and the bumper stands out. */
  bend([x, y, z]) {
    const { nose, tail } = this.type
    const u = Math.min(1, Math.abs(x) / this.half)
    const round = 0.1 * u ** 2 + 0.2 * u ** 7
    const lean = 0.1 * Math.max(0, y - 0.5) ** 1.5 + 0.25 * Math.max(0, 0.36 - y) ** 1.2
    const [a, b] = [clamp((nose + 0.9 - z) / 0.9) ** 2, clamp((z - tail + 0.8) / 0.8) ** 2]
    return [x, y, z + a * (round + lean) - b * (round * 0.75 + lean * 0.8)]
  }

  /** Ten points from the middle of the roof to the sill on the right side, before the bend. */
  section(z) {
    const { top, belt, roofIn } = this.type
    const y0 = along(top, z)
    const y5 = Math.min(along(belt, z), y0 - 0.035)
    const g = y0 - y5
    const w = this.wide(z)
    const edge = mix(w * 0.88, w * roofIn, clamp(g / 0.42))
    const y3 = y0 - Math.min(0.075, g * 0.4)
    const low = this.low(z)
    const at = (t) => mix(y5, low, t)
    const t4 = 0.09
    return [
      [0, y0], [edge * 0.55, y0 - Math.min(0.012, g * 0.1)], [edge * 0.87, y0 - Math.min(0.034, g * 0.22)], [edge, y3], [mix(edge, w * 0.955, t4), mix(y3, y5, t4)],
      [w * 0.955, y5], [w * 0.988, at(0.09)], [w, at(0.36)], [w * 0.992, at(0.72)], [w * 0.955, low],
    ].map(([x, y]) => [x, y, z])
  }

  /** A point on the side wall below the windows. `lift` moves it outwards. */
  side(z, y, side, lift = 0) {
    const points = this.section(z).slice(5)
    let k = 1
    while (k < points.length - 1 && points[k][1] > y) k++
    const [a, b] = [points[k - 1], points[k]]
    const t = clamp((a[1] - y) / Math.max(1e-6, a[1] - b[1]))
    const [x, , bent] = this.bend([mix(a[0], b[0], t), y, z])
    return [(x + lift) * side, y, bent]
  }

  /** A point on the front (`end` -1) or the rear (1). `u` goes from -1 to 1 across it. */
  end(end, u, y, lift = 0) {
    const { nose, tail } = this.type
    const z = end < 0 ? nose : tail
    const [x, , bent] = this.bend([u * this.wide(z), y, z])
    return [x, y, bent + end * lift]
  }
}

/** Places along the body where the shape or the colour changes. */
function stations({ nose, tail, top, belt, screens, panes }, { axles, type }, level) {
  const list = [nose, tail, ...screens.flat()]
  if (level === 'far') list.push(...top.map(([z]) => z).filter((_, i) => i % 3 === 0))
  else list.push(...top.map(([z]) => z), ...belt.map(([z]) => z), ...panes.flat())
  const bow = level === 'near' ? 12 : level === 'mid' ? 4 : 0
  if (bow) for (const a of axles) for (const k of steps(-1, 1, bow)) list.push(a + type.arch * Math.sin((k * Math.PI) / 2))
  if (level === 'near') for (const z of steps(nose, nose + 0.6, 4)) list.push(z)
  const sorted = list.filter((z) => z >= nose && z <= tail).sort((a, b) => a - b)
  return sorted.filter((z, i) => i === 0 || z - sorted[i - 1] > 0.012)
}

const within = (parts, z) => parts.some(([a, b]) => z > a && z < b)

function addShell(solid, glass, outside, level) {
  const { type } = outside
  const rows = ROWS[level]
  const zs = stations(type, outside, level)
  const skin = new Skin()
  const pane = level === 'near' ? { shape: glass, kind: 0, colour: WHITE } : { shape: solid, kind: KIND.glass, colour: WHITE }
  const [paint, trim] = [{ shape: solid, kind: KIND.paint, colour: WHITE }, { shape: solid, kind: KIND.trim, colour: TRIM }]
  const [first, last] = [type.panes[0][0], type.panes.at(-1)[1]]
  const sections = zs.map((z) => outside.section(z))
  for (const side of [1, -1]) {
    const points = sections.map((s) => rows.map((r) => outside.bend([s[r][0] * side, s[r][1], s[r][2]])))
    skin.grid(points, (i, k) => {
      const z = (zs[i] + zs[i - 1]) / 2
      const [from, to] = [rows[k - 1], rows[k]]
      if (to <= 3 && within(type.screens, z)) return pane
      if (to === 5 && from >= 3) return within(type.panes, z) ? pane : z > first && z < last ? trim : paint
      return to === 9 && level !== 'far' && type.clad ? trim : paint
    }, side < 0)
  }
  for (const end of [0, sections.length - 1]) {
    const s = sections[end]
    const across = rows.filter((r) => r <= 5).map((r) => s[r])
    const down = rows.filter((r) => r >= 5).map((r) => s[r])
    const grid = down.map(([dx, dy], i) => {
      const t = 1 - i / (down.length - 1)
      const half = across.map(([x, y]) => [(x / down[0][0]) * dx, dy + (y - down[0][1]) * t, s[0][2]])
      return [...half.slice(1).reverse().map(([x, y, z]) => [-x, y, z]), ...half].map((p) => outside.bend(p))
    })
    skin.grid(grid, () => paint, end === 0)
  }
  skin.build()
  // The floor closes the body from below.
  const y = type.sill + 0.01
  const [w, z0, z1] = [outside.half * 0.9, type.nose + 0.2, type.tail - 0.2]
  solid.as({ kind: KIND.lining }, () => solid.poly([[-w, y, z0], [w, y, z0], [w, y, z1], [-w, y, z1]], [0, -1, 0], TYRE))
}

/** A patch that lies on the body. `at(s, t)` is a point of the surface. */
function patch(shape, at, columns, rows, n, colour, kind, uv) {
  shape.as({ kind }, () => {
    for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) {
      const corners = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => [a / columns, b / rows])
      shape.poly(corners.map(([s, t]) => at(s, t)), n, colour, uv && corners)
    }
  })
}

/** Lamps, grille and number plates. A lamp goes around the corner of the body. */
function addEnds(solid, outside, near) {
  const { type } = outside
  const columns = near ? 5 : 2
  const plate = (end, y) => {
    const u = 0.26 / outside.wide(end < 0 ? type.nose : type.tail)
    // The text runs from left to right for somebody who looks at the plate.
    patch(solid, (s, t) => outside.end(end, mix(u, -u, s) * -end, y + t * 0.112, 0.012), near ? 4 : 1, 1, [0, 0, end], PLATE, KIND.plate, true)
    if (near) patch(solid, (s, t) => outside.end(end, mix(u + 0.012, -u - 0.012, s), y - 0.01 + t * 0.132, 0.008), 4, 1, [0, 0, end], TRIM, KIND.trim)
  }
  /** A lamp goes around the corner of the body in one piece. The first number of its uv runs along the front. */
  const lamp = (end, side, [y0, y1], from, colour, kind, lift = 0.012) => {
    const lean = (y1 - y0) * 0.22
    const back = end < 0 ? (near ? 0.3 : 0.24) : near ? 0.22 : 0.18
    const z = end < 0 ? type.nose : type.tail
    const [ahead, beside] = near ? [5, 4] : [2, 1]
    const at = (i, t) => {
      const s = Math.min(1, i / ahead)
      const b = Math.max(0, i - ahead) / beside
      const y = mix(y0 + b * lean, y1 - 0.02 * b, t) + s * lean * -end
      const [x, , bent] = outside.bend([mix(from, 1, s) * outside.wide(z - end * back * b), y, z - end * back * b])
      // At the corner the lamp stands out to both sides.
      const turn = b ? 1 : s ** 6
      return [side * (x + lift * turn), y, bent + end * lift * (b ? 1 - b : 1)]
    }
    solid.as({ kind }, () => {
      for (let i = 0; i < ahead + beside; i++) {
        const corners = [[i, 0], [i + 1, 0], [i + 1, 1], [i, 1]]
        const [n, m] = [i, i + 1].map((k) => { const q = Math.min(1, Math.max(0, (k - ahead + 1.5) / 2)); return [side * (0.3 + q * 0.7), 0, end * (1 - q * 0.8)] })
        const first = solid.normal.length
        solid.poly(corners.map(([k, t]) => at(k, t)), [side * 0.5, 0, end], colour, corners.map(([k, t]) => [Math.min(1, k / ahead) + Math.max(0, k - ahead) * 0.12, t]))
        ;[n, m, m, n].forEach((v, c) => { const l = Math.hypot(...v); v.forEach((q, axis) => (solid.normal[first + c * 3 + axis] = q / l)) })
      }
    })
  }
  const [front, rear] = [along(type.top, type.nose), along(type.top, type.tail)]
  const [head, tail] = [[front - 0.165, front - 0.045], [rear - (type.rearDoors ? 0.42 : 0.2), rear - 0.05]]
  for (const side of [-1, 1]) {
    if (near) lamp(-1, side, [head[0] - 0.012, head[1] + 0.008], 0.6, TRIM, KIND.trim, 0.006)
    lamp(-1, side, near ? [head[0] + 0.045, head[1] - 0.02] : [head[0] + 0.03, head[1]], 0.66, LAMP, KIND.head)
    if (near) lamp(-1, side, [head[0], head[0] + 0.022], 0.62, AMBER, KIND.blinker)
    lamp(1, side, tail, type.rearDoors ? 0.86 : 0.66, RED, KIND.tail)
    if (near) patch(solid, (s, t) => outside.end(1, side * mix(0.7, 0.92, s), mix(tail[0] + 0.02, tail[0] + 0.055, t), 0.018), 3, 1, [0, 0, 1], AMBER, KIND.blinker)
    patch(solid, (s, t) => outside.end(1, side * mix(0.62, 0.84, s), mix(0.33, 0.37, t), 0.012), 2, 1, [0, 0, 1], RED, KIND.trim)
    if (near) patch(solid, (s, t) => outside.end(-1, side * mix(0.64, 0.78, s), mix(0.34, 0.385, t), 0.012), 2, 1, [0, 0, -1], RIM, KIND.chrome)
  }
  const dark = (end, u, y0, y1) => patch(solid, (s, t) => outside.end(end, mix(-u, u, s), mix(y0, y1, t), 0.007), near ? 8 : 4, 1, [0, 0, end], GRILLE, KIND.trim)
  dark(-1, 0.56, front - 0.17, front - 0.055)
  dark(-1, 0.6, type.sill + 0.05, type.sill + 0.17)
  dark(1, 0.72, type.sill + 0.01, type.sill + 0.12)
  if (near) {
    for (const y of [0.075, 0.11, 0.145]) patch(solid, (s, t) => outside.end(-1, mix(-0.54, 0.54, s), front - y + t * 0.009, 0.013), 8, 1, [0, 0, -1], CHROME, KIND.chrome)
    // The third brake lamp is above the rear window.
    const [z] = type.screens[1] ?? [type.tail - 0.13]
    const y = along(type.top, z)
    solid.as({ kind: KIND.tail }, () => solid.block([-0.17, 0.17], [y - 0.02, y + 0.004], [z - 0.005, z + 0.03], RED))
  }
  plate(-1, type.sill + 0.185)
  plate(1, type.rearDoors ? 0.6 : Math.max(0.48, rear - 0.33))
}

/** Lines between the doors, handles, mirrors and rails. */
function addDetails(solid, outside) {
  const { type } = outside
  const line = (z, y0, y1, side) => patch(solid, (s, t) => outside.side(z + (s - 0.5) * 0.011, mix(y0, y1, t), side, 0.0025), 1, 7, [side, 0, 0], GRILLE, KIND.trim)
  for (const side of [-1, 1]) {
    // On the bonnet the edge of the body is lower than the line of the windows.
    const belt = (z) => Math.min(along(type.belt, z), along(type.top, z) - 0.035) - 0.005
    type.doors.forEach((z, i) => {
      line(z, Math.max(type.sill + 0.09, outside.low(z) + 0.02), belt(z), side)
      const next = type.doors[i + 1]
      if (next === undefined) return
      patch(solid, (s, t) => outside.side(mix(z, next, s), type.sill + 0.085 + t * 0.01, side, 0.0025), 6, 1, [side, 0, 0], GRILLE, KIND.trim)
      const [x, y, at] = outside.side(next - 0.17, belt(next) - 0.1, side, 0.012)
      solid.as({ kind: KIND.paint }, () => solid.block([x - 0.014, x + 0.014], [y - 0.014, y + 0.014], [at - 0.085, at + 0.085], WHITE))
    })
    // The line along the shoulder catches the light.
    patch(solid, (s, t) => outside.side(mix(type.nose + 0.45, type.tail - 0.3, s), belt(mix(type.nose + 0.45, type.tail - 0.3, s)) - 0.005 + t * 0.012, side, 0.004), 14, 1, [side, 0.4, 0], TRIM, KIND.trim)
    const z = type.panes[0][0] + 0.06
    const [x, y] = outside.side(z, belt(z), side)
    const ball = new THREE.SphereGeometry(1, 14, 9)
    // The back of the housing is flat and has the glass.
    const { position } = ball.attributes
    for (let i = 0; i < position.count; i++) position.setZ(i, Math.min(position.getZ(i), 0.45))
    solid.as({ kind: KIND.paint }, () => solid.add(ball, new THREE.Matrix4().makeScale(0.115, 0.075, 0.062).setPosition(x + side * 0.12, y + 0.085, z), WHITE))
    solid.as({ kind: KIND.chrome }, () => solid.poly(steps(0, Math.PI * 2, 14).slice(1).map((a) => [x + side * 0.12 + Math.cos(a) * 0.09, y + 0.085 + Math.sin(a) * 0.056, z + 0.03]), [0, 0, 1], RIM))
    solid.as({ kind: KIND.trim }, () => solid.bar([[x - side * 0.03, y + 0.02, z], [x + side * 0.07, y + 0.05, z]], 0.017, TRIM, 5))
    if (type.rails) {
      const at = (s) => outside.section(s)[2]
      const [a, b] = [type.screens[0][1] + 0.18, type.screens[1][0] - 0.12]
      solid.as({ kind: KIND.chrome }, () => solid.bar(steps(a, b, 6).map((s, i) => [at(s)[0] * side, at(s)[1] + (i % 6 ? 0.05 : 0.012), s]), 0.014, RIM, 5))
    }
  }
  if (type.rearDoors) {
    patch(solid, (s, t) => outside.end(1, (s - 0.5) * 0.014, mix(0.42, 0.88, t), 0.006), 1, 1, [0, 0, 1], GRILLE, KIND.trim)
    patch(solid, (s, t) => outside.bend([(s - 0.5) * 0.014, along(type.top, type.tail - t * 0.1), type.tail - t * 0.1]).map((v, i) => v + (i === 2 ? 0.008 : 0)), 1, 4, [0, 0, 1], GRILLE, KIND.trim)
  }
  const back = type.screens[1]?.[0] ?? type.tail - 0.3
  const roof = along(type.top, back - 0.12)
  solid.as({ kind: KIND.trim }, () => solid.slab([[back - 0.2, roof], [back - 0.09, roof + 0.05], [back - 0.05, roof + 0.05], [back - 0.04, roof - 0.01]], [-0.014, 0.014], TRIM))
}

/** Seats, dashboard and a driver. The shader hides the driver of a parked car. */
function addCabin(solid, outside) {
  const { type } = outside
  const front = type.screens[0][1]
  const base = type.belt[0][1] - 0.72
  const seat = (x0, x1, z) => {
    solid.block([x0, x1], [base + 0.08, base + 0.24], [z - 0.5, z], SEAT, '-y')
    solid.slab([[z - 0.09, base + 0.2], [z + 0.06, base + 0.84], [z + 0.16, base + 0.84], [z + 0.05, base + 0.2]], [x0, x1], SEAT)
  }
  const z = front + 0.72
  solid.as({ kind: KIND.inside }, () => {
    for (const side of [-1, 1]) {
      seat(side * 0.4 - 0.23, side * 0.4 + 0.23, z)
      solid.slab([[z + 0.08, base + 0.87], [z + 0.1, base + 1.02], [z + 0.17, base + 1.02], [z + 0.16, base + 0.87]], [side * 0.4 - 0.12, side * 0.4 + 0.12], SEAT)
    }
    if (type.panes.length > 1) seat(-0.62, 0.62, z + 0.95)
    const [w, y] = [outside.half * 0.86, along(type.belt, front) - 0.02]
    solid.slab([[front - 0.68, y - 0.35], [front - 0.68, y - 0.02], [front - 0.3, y], [front - 0.14, y - 0.09], [front - 0.14, y - 0.35]], [-w, w], TRIM)
    solid.add(new THREE.TorusGeometry(0.18, 0.016, 5, 16), new THREE.Matrix4().makeRotationX(-0.42).setPosition(-0.4, y + 0.02, front + 0.02), TRIM)
    // The load room of a van is closed.
    if (type.rearDoors) solid.poly([[-w, base, z + 0.25], [w, base, z + 0.25], [w * 0.86, 1.86, z + 0.25], [-w * 0.86, 1.86, z + 0.25]], [0, 0, -1], SEAT)
  })
  addDriver(solid, -0.4, base + 0.2, z - 0.1)
}

function addDriver(solid, x, y, z) {
  const add = (geometry, at, colour) => solid.add(geometry, new THREE.Matrix4().setPosition(...at), colour)
  solid.as({ kind: KIND.driver, move: [0, z, 0] }, () => {
    add(new THREE.CapsuleGeometry(0.17, 0.3, 3, 9), [x, y + 0.34, z], CLOTH)
    add(new THREE.SphereGeometry(0.105, 10, 8), [x, y + 0.76, z - 0.03], SKIN)
    add(new THREE.SphereGeometry(0.115, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), [x, y + 0.79, z - 0.02], TRIM)
    for (const side of [-1, 1]) solid.bar([[x + side * 0.17, y + 0.46, z], [x + side * 0.2, y + 0.26, z - 0.22], [x + side * 0.14, y + 0.36, z - 0.42]], 0.045, CLOTH, 6)
  })
}

/** One wheel. `x` is its outer side, and `axle` its place along the vehicle. */
export function addWheel(solid, { x, axle, radius, wide = 0.2, level, dark = false }) {
  const side = Math.sign(x)
  const sides = { near: 22, mid: 10, far: 6 }[level]
  const p = (r, a, d = 0) => [x - side * d, radius + Math.sin(a) * r, axle + Math.cos(a) * r]
  const angles = steps(0, Math.PI * 2, sides)
  const ring = (r0, r1, d0, d1, colour, kind = KIND.trim) => solid.as({ kind }, () => {
    for (let i = 1; i < angles.length; i++) {
      const [a, b] = [angles[i - 1], angles[i]]
      solid.poly(r0 ? [p(r0, a, d0), p(r1, a, d1), p(r1, b, d1), p(r0, b, d0)] : [p(0, 0, d0), p(r1, a, d1), p(r1, b, d1)], [side, 0, 0], colour)
    }
  })
  const rim = radius * 0.68
  solid.as({ move: wheelMove(axle, radius, x - side * wide / 2) }, () => {
    if (level !== 'far') solid.as({ kind: KIND.trim }, () => {
      for (let i = 1; i < angles.length; i++) {
        const [a, b] = [angles[i - 1], angles[i]]
        const m = (a + b) / 2
        solid.poly([p(radius, a, 0.02), p(radius, b, 0.02), p(radius, b, wide), p(radius, a, wide)], [0, Math.sin(m), Math.cos(m)], TYRE)
      }
    })
    ring(rim, radius, 0, 0.02, TYRE)
    if (level !== 'near') return ring(0, rim, 0.01, 0.01, dark ? TYRE : RIM, KIND.chrome)
    ring(0, rim, 0.06, 0.06, GRILLE)
    ring(rim * 0.9, rim, 0.012, 0, RIM, KIND.chrome)
    solid.as({ kind: KIND.chrome }, () => {
      for (let k = 0; k < 5; k++) for (const lean of [-0.17, 0.17]) {
        const a = (k / 5) * Math.PI * 2 + lean
        const w = 0.075
        solid.poly([p(rim * 0.16, a - 0.45, 0.022), p(rim * 0.95, a - w, 0.01), p(rim * 0.95, a + w, 0.01), p(rim * 0.16, a + 0.45, 0.022)], [side, 0, 0], RIM)
      }
      solid.poly(steps(0, Math.PI * 2, 10).slice(1).map((a) => p(rim * 0.2, a, 0.014)), [side, 0, 0], CHROME)
    })
  })
}

/** The dark room around a wheel. */
function addLining(solid, outside, level) {
  const { arch, wheel, sill } = outside.type
  for (const z of outside.axles) for (const side of [-1, 1]) solid.as({ kind: KIND.lining }, () => {
    const [x0, x1] = [side * (outside.half - 0.42), side * (outside.wide(z) * 0.955)]
    const bow = steps(Math.PI, 0, level === 'near' ? 10 : 4).map((a) => [z + Math.cos(a) * arch, wheel + Math.sin(a) * arch])
    const ring = [[z - arch, sill], ...bow, [z + arch, sill]]
    for (let i = 1; i < ring.length; i++) {
      const [[az, ay], [bz, by]] = [ring[i - 1], ring[i]]
      solid.poly([[x0, ay, az], [x1, ay, az], [x1, by, bz], [x0, by, bz]], [0, wheel - (ay + by) / 2, z - (az + bz) / 2], TYRE)
    }
    solid.poly(ring.map(([rz, ry]) => [x0, ry, rz]), [side, 0, 0], TYRE)
  })
}

/** Adds a car or a van. `level` is near, mid or far. */
export function addCar(solid, glass, type, level) {
  const outside = new Outside(type)
  addShell(solid, glass, outside, level)
  if (level !== 'far') addLining(solid, outside, level)
  addEnds(solid, outside, level === 'near')
  if (level === 'near') {
    addDetails(solid, outside)
    addCabin(solid, outside)
  }
  for (const axle of outside.axles) for (const side of [-1, 1]) addWheel(solid, { x: side * (outside.half - 0.035), axle, radius: type.wheel, level })
}
