import * as THREE from 'three'
import { SNOW } from '../city/building.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { rng } from '../random.js'
import { curtain, face } from './parts/building.js'
import { paving } from './parts/shapes.js'

// Estonian National Museum. Its roof goes on from an old runway and rises for 355 m to a deep open entrance.
// The outline and the roof are from the 3D building model, and the entrance from the ground plan and from photos.
// The house has two parts, because tiles near the player get their detail one by one.
export const ids = [6709497, 6109929]

const LENGTH = 355
const WIDTH = 71.4
const [ALONG, ACROSS] = [[0.91991, -0.39205], [0.39205, 0.91991]]
/** s goes from the entrance along the building, d across it to the south, y is a scene height. */
const F = wallFrame([1215.7, -1711.4], ALONG, ACROSS)
const spot = ([s, d]) => {
  const [x, , z] = F.at(s, 0, d)
  return [x, z]
}

const FLOOR = 17.95
/** Height at the foot of the glass. Below it the building stands on concrete, or crosses the pond. */
const FOOT = 17.3
const UNDERSIDE = 16.3
/** The two parts of the house meet at PART. The pond and two paths go below the house between the BANKS. */
const PART = 118
const BANKS = [72, 128]
const roofAt = (s) => 32.2 - 0.031 * s
/** The ceiling below the roof of the entrance falls from its thin front edge to the doors. */
const ceilingAt = (s) => 31.9 - 0.193 * s
const FALL = 0.193

/** Glass walls go from two corners back to the doors. The north corner of the roof hangs free. */
const [NORTH, DOOR_N, DOOR_S, SOUTH] = [[20.6, 0], [48.6, 37.8], [48.6, 45.2], [0, WIDTH]]
const northArm = (d) => 20.6 + d / 1.35
const southArm = (d) => (WIDTH - d) / 0.539
/** The runway comes 67 m into the other end. */
const NOTCH = { s: 288.4, d0: 21.8, d1: 48.8, south: 344.4 }

const CONCRETE = rgb('#a5a49e')
const PAVING = rgb('#a3a19b')
const SWEPT = rgb('#dcdad4')
const CEILING = rgb('#8a7458')
const JOINT = rgb('#3c3227')
const RIM = rgb('#b9bdbd')
const DARK = rgb('#14191b')
const STEEL = rgb('#5b6064')
const PALE = [1.9, 2, 1.85]

// Openings in the roof from the 3D building model: courtyards, and skylights of the lit halls.
const COURTS = [[[29.7, 12.3], [39.5, 12.2], [39.7, 25.8]], [[78.4, 13.4], [109.5, 13.4], [109.5, 26.6], [78.4, 26.6]], [[86.6, 46.6], [113, 46.6], [113, 56], [86.6, 56]]]
const SKYLIGHTS = [[39.6, 47.6, 49.6, 61.5], [60.7, 74.7, 29.6, 35.9], [131, 138.1, 49.4, 60.1], [179.5, 187.1, 21.1, 35.4], [231.6, 239.7, 52.6, 63.5], [259.8, 263.9, 21.5, 35.5], [277.3, 284.9, 52.1, 63.5]]

/** Straight paths to the entrance with low lamps on one side: from, to, and the side. */
const PATHS = [[[1220, -1693.1], [1124, -1690.5], 1], [[1216, -1678.3], [1140, -1727], -1], [[1217, -1676.4], [1147, -1658.3], 1]]
const LAMP_STEP = 5
const LAMP_SIDE = 2

const plazaAt = (s) => Math.min(FLOOR, 17.05 + 0.0245 * s)

const [FRONT, REAR] = ids
const along = (x, z) => (x - 1215.7) * ALONG[0] + (z + 1711.4) * ALONG[1]

/** The floor below the roof. The ground model has the slope to the pond here. */
export const deck = ({ id }) => (id === FRONT ? { ring: [[0, 0], NORTH, DOOR_N, DOOR_S, SOUTH].map(spot).reverse(), height: (x, z) => plazaAt(along(x, z)) } : null)

/** The town has lanterns of the old kind along the paths. */
export const keepOut = ({ id }) => (id === FRONT ? [[[-6, -8], [52, -8], [52, 80], [-6, 80]].map(spot).reverse(), ...PATHS.map(strip)] : [])

function strip([a, b]) {
  const { normal: n, dir: [dx, dz] } = edge([a, b], 0)
  const [p, q] = [[a[0] - dx * 4, a[1] - dz * 4], [b[0] + dx * 4, b[1] + dz * 4]]
  return [[p, 4], [q, 4], [q, -4], [p, -4]].map(([[x, z], k]) => [x + n[0] * k, z + n[1] * k])
}

export function build(ctx, site) {
  const random = rng(site.id)
  const { far, ground } = site
  const glass = ctx.printed ?? ctx.plaster
  if (site.id === FRONT) front()
  else rear()

  /** Outer wall between two corners [s, d], in the direction of a map outline. */
  function wallOf(p, q) {
    const e = edge([spot(p), spot(q)], 0)
    return { ...wallFrame(e.a, e.dir, e.normal), length: e.length }
  }

  /** Printed glass from FOOT up to the roof or the ceiling. */
  function printed(p, q, topAt, hall = 1) {
    const wall = wallOf(p, q)
    const [y0, y1] = [topAt(p[0]), topAt(q[0])]
    const corners = [[0, FOOT, y0], [wall.length, FOOT, y1], [wall.length, y1, y1], [0, y0, y0]]
    // The colours are different at each corner, and `poly` takes one colour.
    const from = glass.color.length
    glass.poly(corners.map(([s, y]) => wall.at(s, y)), [wall.n[0], 0, wall.n[1]], [1, 1, 1], corners.map(([s, y]) => [s + p[0], y]))
    corners.forEach(([, y, top], i) => glass.color.splice(from + i * 3, 3, y - FLOOR, top - y, hall))
    return wall
  }

  /** Concrete from the glass down into the ground. */
  function base(p, q, { y1 = FOOT, y0 } = {}) {
    const wall = wallOf(p, q)
    const low = y0 ?? Math.min(...Array.from({ length: 9 }, (_, k) => wall.at((k * wall.length) / 8, 0)).map(([x, , z]) => ground(x, z))) - 0.6
    if (low < y1) face(ctx.plaster, wall, 0, wall.length, low, y1, CONCRETE)
    return wall
  }

  function roof(outline) {
    ctx.snow.concave(outline.map(([s, d]) => F.at(s, roofAt(s), d)), [0.031 * ALONG[0], 1, 0.031 * ALONG[1]], SNOW)
  }

  /** The thin metal edge of the roof along a wall. */
  function rim(p, q) {
    const wall = wallOf(p, q)
    const at = (s, y, d) => wall.at(s, y + roofAt(p[0] + ((q[0] - p[0]) * s) / wall.length), d)
    const L = wall.length
    ctx.metal.poly([at(0, -0.3, 0.06), at(L, -0.3, 0.06), at(L, 0.05, 0.06), at(0, 0.05, 0.06)], [wall.n[0], 0, wall.n[1]], RIM)
    ctx.snow.poly([at(0, 0.05, 0.06), at(L, 0.05, 0.06), at(L, 0.05, -0.3), at(0, 0.05, -0.3)], [0, 1, 0], SNOW)
  }

  function openings(inPart) {
    const lay = (builder, ring, lift, colour) => builder.poly(ring.map(([s, d]) => F.at(s, roofAt(s) + lift, d)), [0, 1, 0], colour)
    for (const ring of COURTS.filter((r) => inPart(r[0][0]))) lay(ctx.metal, ring, 0.04, DARK)
    for (const [s0, s1, d0, d1] of SKYLIGHTS.filter((r) => inPart(r[0]))) {
      ctx.metal.box(F, s0, s1, roofAt(s1) - 0.1, roofAt(s0) + 0.2, d0, d1, STEEL, { back: true })
      ctx.glow.poly([[s0 + 0.2, d0 + 0.2], [s1 - 0.2, d0 + 0.2], [s1 - 0.2, d1 - 0.2], [s0 + 0.2, d1 - 0.2]].map(([s, d]) => F.at(s, roofAt(s0) + 0.23, d)), [0, 1, 0], [0.3, 0.34, 0.3])
    }
  }

  /** Light that comes through the glass on the snow in front of a wall. */
  function shine(p, q, step = 16) {
    const wall = wallOf(p, q)
    for (let s = step / 2; s < wall.length; s += step) {
      const [x, , z] = wall.at(s, 0, 2.2)
      ctx.field.add(x, Math.max(FOOT, ground(x, z)) + 1.2, z, '#d2ffee', 13, 13)
    }
  }

  function front() {
    const [b0] = BANKS
    roof([[0, 0], [0, WIDTH], [PART, WIDTH], [PART, 0]])
    for (const [p, q] of [[[0, 0], [PART, 0]], [[PART, WIDTH], SOUTH], [SOUTH, [0, 0]]]) rim(p, q)
    openings((s) => s < PART)

    printed(NORTH, [PART, 0], roofAt)
    printed([PART, WIDTH], SOUTH, roofAt)
    printed(SOUTH, DOOR_S, ceilingAt)
    printed(DOOR_N, NORTH, ceilingAt)
    edgeOfRoof()
    for (const [p, q] of [[NORTH, [b0, 0]], [[b0, WIDTH], SOUTH], [[b0, 0], [b0, WIDTH]]]) base(p, q, { y1: p[0] === q[0] ? UNDERSIDE : FOOT })
    bridge(b0, PART)
    partition(1)
    shine(NORTH, [PART, 0])
    shine([PART, WIDTH], SOUTH)
    // `deck` would set a lower limit for walls that people can go under.
    ctx.colliders.push({ ring: [[b0, 0], [b0, WIDTH], SOUTH, DOOR_S, DOOR_N, NORTH].map(spot), y0: -99 })
    ctx.colliders.push({ ring: [[b0, 0], [PART, 0], [PART, WIDTH], [b0, WIDTH]].map(spot), y0: UNDERSIDE - 1 })
    ceiling()
    plaza()
    doors(DOOR_S, DOOR_N, FLOOR, ceilingAt(DOOR_N[0]))
    PATHS.forEach(lamps)
    path(PATHS[0])
  }

  function rear() {
    const { s, d0, d1, south } = NOTCH
    const [, b1] = BANKS
    roof([[PART, 0], [PART, WIDTH], [south, WIDTH], [south, d1], [s, d1], [s, d0], [LENGTH, d0], [LENGTH, 0]])
    for (const [p, q] of [[[PART, 0], [LENGTH, 0]], [[LENGTH, 0], [LENGTH, d0]], [[LENGTH, d0], [s, d0]], [[s, d0], [s, d1]], [[s, d1], [south, d1]], [[south, d1], [south, WIDTH]], [[south, WIDTH], [PART, WIDTH]]]) rim(p, q)
    openings((at) => at >= PART)
    printed([PART, 0], [LENGTH, 0], roofAt)
    printed([south, WIDTH], [PART, WIDTH], roofAt)
    for (const [p, q] of [[[LENGTH, 0], [LENGTH, d0]], [[LENGTH, d0], [s, d0]], [[s, d1], [south, d1]], [[south, d1], [south, WIDTH]]]) {
      const wall = wallOf(p, q)
      ctx.plaster.poly([wall.at(0, FOOT), wall.at(wall.length, FOOT), wall.at(wall.length, roofAt(q[0])), wall.at(0, roofAt(p[0]))], [wall.n[0], 0, wall.n[1]], CONCRETE)
    }
    for (const [p, q] of [[[b1, 0], [LENGTH, 0]], [[south, WIDTH], [b1, WIDTH]], [[b1, WIDTH], [b1, 0]]]) base(p, q, { y1: p[0] === q[0] ? UNDERSIDE : FOOT })
    bridge(PART, b1)
    partition(-1)
    shine([PART, 0], [LENGTH, 0])
    shine([south, WIDTH], [PART, WIDTH])
    doors([s, d0], [s, d1], FLOOR + 0.1, roofAt(s) - 0.3)
    ctx.colliders.push({ ring: [[b1, 0], [LENGTH, 0], [LENGTH, d0], [s, d0], [s, d1], [south, d1], [south, WIDTH], [b1, WIDTH]].map(spot) })
    ctx.colliders.push({ ring: [[PART, 0], [b1, 0], [b1, WIDTH], [PART, WIDTH]].map(spot), y0: UNDERSIDE - 1 })
  }

  /** Closes the end where the other part begins. */
  function partition(k) {
    ctx.plaster.poly([[0, UNDERSIDE], [WIDTH, UNDERSIDE], [WIDTH, roofAt(PART)], [0, roofAt(PART)]].map(([d, y]) => F.at(PART, y, d)), [ALONG[0] * k, 0, ALONG[1] * k], CONCRETE)
  }

  /** The part over the pond: a beam below the glass on both sides, and the underside of the floor. */
  function bridge(s0, s1) {
    base([s0, 0], [s1, 0], { y0: UNDERSIDE })
    base([s1, WIDTH], [s0, WIDTH], { y0: UNDERSIDE })
    ctx.plaster.poly([[s0, 0], [s1, 0], [s1, WIDTH], [s0, WIDTH]].map(([s, d]) => F.at(s, UNDERSIDE, d)), [0, -1, 0], CONCRETE)
    const [m, d] = [(s0 + s1) / 2, WIDTH / 2]
    for (const at of [12, d, WIDTH - 12]) {
      const [x, , z] = F.at(m, 0, at)
      ctx.field.add(x, Math.max(ground(x, z) + 2.5, UNDERSIDE - 1.5), z, '#ffe2b0', 24, 20)
    }
  }

  /** North of the glass the roof goes on for 20 m. Its side is a wedge of the same glass. */
  function edgeOfRoof() {
    const wall = wallOf([0, 0], NORTH)
    const corners = [[0, ceilingAt(0), roofAt(0)], [NORTH[0], ceilingAt(NORTH[0]), roofAt(NORTH[0])], [NORTH[0], roofAt(NORTH[0]), roofAt(NORTH[0])], [0, roofAt(0), roofAt(0)]]
    const from = glass.color.length
    glass.poly(corners.map(([s, y]) => wall.at(s, y)), [wall.n[0], 0, wall.n[1]], [1, 1, 1], corners.map(([s, y]) => [s, y]))
    corners.forEach(([, y, top], i) => glass.color.splice(from + i * 3, 3, y - FLOOR, top - y, 0))
  }

  function ceiling() {
    const k = Math.hypot(FALL, 1)
    const down = [(-FALL * ALONG[0]) / k, -1 / k, (-FALL * ALONG[1]) / k]
    ctx.metal.concave([[0, 0], NORTH, DOOR_N, DOOR_S, SOUTH].map(([s, d]) => F.at(s, ceilingAt(s), d)), down, CEILING)
    if (far) return
    const strip = (a, b, [ds, dd]) => ctx.metal.poly([[a, -1], [b, -1], [b, 1], [a, 1]].map(([[s, d], side]) => F.at(s + ds * side, ceilingAt(s + ds * side) - 0.03, d + dd * side)), down, JOINT)
    for (let s = 1.5; s < DOOR_N[0]; s += 3) strip([s, Math.max(0, (s - NORTH[0]) * 1.35)], [s, WIDTH - s * 0.539], [0.035, 0])
    for (let d = 1.5; d < WIDTH; d += 3) strip([0, d], [Math.min(DOOR_N[0], northArm(d), southArm(d)), d], [0, 0.035])
  }

  /** Pale concrete floor with rows of small lamps in it. */
  function plaza() {
    const bend = (FLOOR - plazaAt(0)) / 0.0245
    const at = (s, d) => F.at(s, plazaAt(s), d)
    const [n, f] = [(s) => Math.max(0, (s - NORTH[0]) * 1.35), (s) => WIDTH - s * 0.539]
    const rows = [0, NORTH[0], bend, DOOR_N[0]]
    for (let k = 1; k < rows.length; k++) {
      const [a, b] = [rows[k - 1], rows[k]]
      ctx.plaster.poly([at(a, n(a)), at(b, n(b)), at(b, f(b)), at(a, f(a))], [0, 1, 0], PAVING)
    }
    const edgeWall = wallOf([0, WIDTH], [0, 0])
    face(ctx.plaster, edgeWall, 0, WIDTH, plazaAt(0) - 1.2, plazaAt(0), PAVING)
    const side = wallOf([0, 0], NORTH)
    ctx.plaster.poly([side.at(0, 15.5), side.at(NORTH[0], 15.5), side.at(NORTH[0], plazaAt(NORTH[0])), side.at(0, plazaAt(0))], [side.n[0], 0, side.n[1]], PAVING)
    // Snow blows in for a few metres.
    ctx.snow.poly([[0, 0.3], [2.4, 0.3], [1.1, WIDTH * 0.4], [1.9, WIDTH * 0.7], [0, WIDTH - 1]].map(([s, d]) => F.at(s, plazaAt(s) + 0.015, d)), [0, 1, 0], SNOW)
    for (let s = 5; s < 46; s += 6.5) for (let d = 5; d < WIDTH - 3; d += 7) {
      if (d < n(s) + 2.5 || d > f(s) - 2.5) continue
      ctx.glow.poly(Array.from({ length: 6 }, (_, k) => F.at(s + 0.13 * Math.cos((k * Math.PI) / 3), plazaAt(s) + 0.012, d + 0.13 * Math.sin((k * Math.PI) / 3))), [0, 1, 0], PALE)
    }
    for (const [s, d] of [[7, 9], [7, 24], [7, 40], [7, 57], [20, 10], [20, 25], [20, 41], [20, 54], [33, 27], [33, 41], [33, 50], [43, 41.5]]) {
      const high = ceilingAt(s) - plazaAt(s)
      ctx.field.add(...F.at(s, plazaAt(s) + high * 0.5, d), '#f3ffe9', 34 + high * 2, 16 + high * 0.5)
    }
  }

  function doors(p, q, y0, y1) {
    const wall = wallOf(p, q)
    curtain(ctx, wall, { y0, y1: y0 + 2.7, floors: 1, spandrel: 0, bay: 1.25, random, lit: 1, levels: [0.75, 1], run: 9, colour: STEEL, far, d: 0.01, shelves: false })
    curtain(ctx, wall, { y0: y0 + 2.7, y1, floors: 1, spandrel: 0, bay: 2.5, random, lit: 1, levels: [0.75, 1], run: 9, colour: STEEL, far, d: 0.01, shelves: false })
    face(ctx.plaster, wall, 0, wall.length, y0 - 1.5, y0, CONCRETE)
    ctx.field.add(...wall.at(wall.length / 2, y0 + 2.5, 2.5), '#ffe4b8', 26, 14)
  }

  /** The straight path to the doors is swept. */
  function path([a, b]) {
    const { dir, normal, length } = edge([a, b], 0)
    const wall = wallFrame(a, dir, normal)
    paving(ctx.plaster, wall, { s0: -5, s1: length, d0: -1.2, d1: 1.2, ground, lift: 0.05, step: 2, colour: SWEPT })
  }

  function lamps([a, b, side]) {
    const { dir, length } = edge([a, b], 0)
    const n = [-dir[1] * side, dir[0] * side]
    for (let s = 3; s < length; s += LAMP_STEP) {
      const [x, z] = [a[0] + dir[0] * s + n[0] * LAMP_SIDE, a[1] + dir[1] * s + n[1] * LAMP_SIDE]
      const y = ground(x, z)
      const part = (builder, r, y0, y1, colour, open) => builder.add(new THREE.CylinderGeometry(r, r, y1 - y0, far ? 4 : 7, 1, open), new THREE.Matrix4().makeTranslation(x, y + (y0 + y1) / 2, z), colour)
      part(ctx.metal, 0.085, -0.1, 0.86, STEEL, true)
      part(ctx.glow, 0.065, 0.86, 0.94, [4.4, 3.9, 2.9], true)
      part(ctx.metal, 0.09, 0.94, 1.02, STEEL, false)
      part(ctx.snow, 0.085, 1.02, 1.07, SNOW, false)
      ctx.field.add(x, y + 1.1, z, '#ffe6bb', 5, 6)
      ctx.colliders.push({ x, z, r: 0.1, y0: -99 })
    }
  }
}
