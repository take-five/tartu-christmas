import { rgb } from '../geo/MeshBuilder.js'
import { wallOf } from '../city/facade.js'
import { OFFICE } from '../city/facade/glass.js'
import { area } from '../geo/polygon.js'
import { rng } from '../random.js'
import { face, flat, flatRoof, footing, plainSeed } from './parts/building.js'
import { BRAND } from './parts/brands.js'
import { flipped, glass } from './parts/frames.js'
import { lettering } from './parts/lettering.js'
import { disc, inset, poster } from './parts/shapes.js'

// Bank at the corner of Turu and Soola street. The two glass fronts and the first metres of the brown part follow
// an evening photo from Tasku. The end of the Soola front and the yard side are guesses. Roof heights are from the
// survey, and the other heights are from the photo.
export const ids = [30235698]

/** Heights count from the pavement at the corner. The survey has the roof 18.2 m above a floor that is 0.35 m lower. */
const [ROOF, STREET, FLOOR, SILL, PANE] = [17.85, 3.4, 3.3, 4.9, 1.6]

/** Walls of the outline. Both glass fronts start at the corner of the crossing. */
const [SOOLA, TURU, STEP, STAIR] = [4, 5, 3, 2]
const PLAIN = [0, 1]
const YARD = [6, 7, 8, 9, 10, 11]
const NEIGHBOUR = 12
/** The street floor stands back below the glass fronts. */
const BACK = 1.2
const BROWN_TOP = 14.7
/** Technical floors on the roof, from the 3D building model. */
const UPPER = [
  { ring: [[434.12, 395.21], [440.44, 402.35], [450.91, 393.07], [444.79, 386.06]], top: 21.45 },
  { ring: [[446.71, 388.25], [450.91, 393.07], [457.08, 386.28], [452.11, 379.64]], top: 19.25 },
]

const BAND = rgb('#57514b')
const JOINT = rgb('#1f1f20')
const BROWN = rgb('#5a3f31')
const PALE = rgb('#aaa79f')
const GREY = rgb('#6d6a66')
const DARK = rgb('#2b2624')
const FRAME = rgb('#25282b')
const STEEL = rgb('#59626a')
const EDGE = [1.7, 0.75, 0.14]
const RED = [1.15, 0.075, 0.012]
const SUN = [1.15, 0.58, 0.08]
const RAY = [1, 0.3, 0.03]
const WHITE = [1.3, 1.35, 1.4]
const FAIRY = [4.4, 2.8, 0.9]

/** Panes of one third of the Soola front: distance from its start, and width. */
const UNIT = [[0.3, 2.2], [2.65, 0.5], [3.3, 2.4]]
const THIRD = 5.95

export function build(ctx, site) {
  const { far, ring } = site
  const random = rng(ids[0])
  const { low } = footing(site)
  const base = site.ground(...ring[TURU])
  const walls = ring.map((_, i) => wallOf(ring, i))
  const [soola, turu] = [mirrored(walls[SOOLA]), walls[TURU]]
  const roof = base + ROOF - 0.3
  const street = base + STREET

  // Only the street floor stops people, because the floors above reach over the pavement.
  const depths = ring.map((_, i) => (i === SOOLA || i === TURU ? BACK : 0))
  const foot = inset(ring, depths)
  ctx.colliders.push({ ring: foot })

  for (const [wall, rows] of [[soola, soolaRows()], [turu, turuRows()]]) glassFront(wall, rows)
  streetFloor()
  stairPart()
  for (const i of PLAIN) plain(walls[i], BROWN, 0.45)
  for (const i of YARD) plain(walls[i], GREY, 0.4)
  face(ctx.plaster, walls[NEIGHBOUR], 0, walls[NEIGHBOUR].length, low - 0.4, roof, GREY)
  roofs()
  signs()
  for (const c of [1.3, 11.3]) lightCurtain(c)

  function office(wall, s0, s1, y0, y1, on = true, d = 0.02) {
    const seed = plainSeed(random, false) + OFFICE
    glass(ctx, wall, s0, s1, y0, y1, seed, on ? random.range(0.42, 0.72) : 0.02, d)
    if (!far) frame(wall, s0, s1, y0, y1, d)
  }

  function frame(wall, s0, s1, y0, y1, d = 0.02, t = 0.05) {
    for (const [a, b, u, v] of [[s0 - t, s0, y0, y1], [s1, s1 + t, y0, y1], [s0 - t, s1 + t, y0 - t, y0], [s0 - t, s1 + t, y1, y1 + t]]) ctx.metal.box(wall, a, b, u, v, 0, d + 0.05, FRAME)
  }

  /** Lists of [floor, start, width, lit]. */
  function soolaRows() {
    const unit = (floor, k, lit) => UNIT.map(([s, w]) => [floor, k * THIRD + s, w, lit()])
    const [on, some] = [() => true, () => random() < 0.8]
    return [
      ...[0, 1, 2].flatMap((k) => unit(0, k, on)),
      ...[0, 1].flatMap((k) => unit(1, k, some)), [1, 12.2, 2, true], [1, 14.6, 0.5, false], [1, 15.5, 2.2, false],
      ...[0, 1].flatMap((k) => unit(2, k, on)), [2, 12.6, 0.8, true], [2, 14.5, 0.8, false], [2, 16.4, 0.8, true],
      ...[0, 1].flatMap((k) => unit(3, k, some)), [3, 12.6, 0.8, false], [3, 14.5, 0.8, false], [3, 16.4, 0.8, false],
    ]
  }

  function turuRows() {
    return [0, 1, 2, 3].flatMap((floor) => [0, 1, 2, 3, 4].flatMap((k) => {
      const lit = random() < 0.85
      return [[floor, 0.4 + k * 3.66, 1.5, lit], [floor, 2.05 + k * 3.66, 1.6, lit]]
    }))
  }

  /** Four floors of dark glass bands with a grid of joints, above an edge of orange light. */
  function glassFront(wall, rows) {
    const L = wall.length
    face(ctx.paint, wall, 0, L, street, roof, BAND)
    for (const [floor, s, w, lit] of rows) {
      const y = base + SILL + floor * FLOOR
      office(wall, s, s + w, y, y + PANE, lit)
    }
    if (!far) {
      const count = Math.round(L / 2.95)
      for (let k = 0; k <= count; k++) ctx.metal.box(wall, (k * L) / count - 0.02, (k * L) / count + 0.02, street, roof, 0, 0.04, JOINT)
      for (let floor = 0; floor < 4; floor++) for (const y of [SILL - 0.12, SILL + PANE + 0.12]) ctx.metal.box(wall, 0, L, base + y + floor * FLOOR - 0.015, base + y + floor * FLOOR + 0.015, 0, 0.035, JOINT)
    }
    if (wall === turu) for (const floor of [0, 2]) brace(wall, 7.72, 10.97, base + SILL + floor * FLOOR)
    ctx.glow.box(wall, -0.04, L, street - 0.16, street, -0.1, 0.06, EDGE)
    for (const s of [4, 12]) ctx.field.add(...wall.at(s, street - 0.7, 1.6), '#ffd9a0', 13, 11)
    for (const [s, y] of [[4.5, 7], [13.5, 7], [4.5, 13], [13.5, 13]]) ctx.field.add(...wall.at(s, base + y, 4), '#e8e2d4', 15, 11)
  }

  /** Steel cross behind the windows of one part. */
  function brace(wall, s0, s1, y) {
    for (const [a, b] of [[s0, s1], [s1, s0]]) ctx.paint.poly([[a, y], [a + 0.14, y], [b, y + PANE], [b - 0.14, y + PANE]].map(([s, h]) => wall.at(s, h, 0.03)), [wall.n[0], 0, wall.n[1]], STEEL)
  }

  function streetFloor() {
    const top = street - 0.12
    flat(ctx.plaster, [ring[SOOLA], ring[TURU], ring[TURU + 1], foot[TURU + 1], foot[TURU], foot[SOOLA]], top, PALE)
    // `flat` looks up, and people see this ceiling from below.
    const under = (a, b, c, d) => ctx.plaster.poly([a, b, c, d].map(([x, z]) => [x, top - 0.01, z]), [0, -1, 0], PALE)
    under(ring[SOOLA], ring[TURU], foot[TURU], foot[SOOLA])
    under(ring[TURU], ring[TURU + 1], foot[TURU + 1], foot[TURU])
    const [a, b] = [mirrored(wallOf(foot, SOOLA)), wallOf(foot, TURU)]
    const wall = (w, s0, s1, colour) => {
      face(ctx.plaster, w, s0, s1, low - 0.4, top, colour)
      if (!far) ctx.plaster.box(w, s0, s1, low - 0.4, base + 0.35, 0, 0.05, PALE)
    }
    const shop = (w, s0, s1, { bays = 1, y0 = 0.12, level = 0.7 } = {}) => {
      face(ctx.plaster, w, s0, s1, low - 0.4, base + y0, PALE)
      const step = (s1 - s0) / bays
      const seed = plainSeed(random, false) + OFFICE
      for (let k = 0; k < bays; k++) {
        glass(ctx, w, s0 + k * step, s0 + (k + 1) * step, base + y0, top, seed, level, 0)
        if (!far) frame(w, s0 + k * step + 0.03, s0 + (k + 1) * step - 0.03, base + y0 + 0.05, top - 0.05, 0)
      }
    }
    const door = (w, s0, s1) => {
      shop(w, s0, s1, { bays: 2, y0: 0.03 })
      ctx.metal.box(w, s0, s1, base + 2.35, base + 2.45, 0, 0.07, FRAME)
      if (!far) for (const s of [(s0 + s1) / 2 - 0.12, (s0 + s1) / 2 + 0.12]) ctx.metal.box(w, s - 0.015, s + 0.015, base + 0.9, base + 1.5, 0.05, 0.1, PALE)
    }
    // Soola street from the corner: the doors, the hall with its stairs, and a brown wall.
    const la = a.length
    door(a, 0, 3.6)
    wall(a, 3.6, 4.4, DARK)
    shop(a, 4.4, 12.6, { bays: 4, y0: 0.3 })
    shop(a, 12.6, 15.4, { bays: 2, y0: 0.35 })
    wall(a, 15.4, la, BROWN)
    poster(ctx, a, { s0: 5.2, s1: 6.6, y0: base + 0.8, y1: base + 2.6, d: 0.02, depth: 0.04, picture: 'ball' })
    stairs(a, 8.8, 12.2)
    // Turu street from the corner.
    const lb = b.length
    door(b, 0, 2.6)
    wall(b, 2.6, 5.4, DARK)
    shop(b, 5.4, 10.8, { bays: 3, y0: 0.5 })
    wall(b, 10.8, 12.4, DARK)
    shop(b, 12.4, 16, { bays: 2, y0: 0.5 })
    wall(b, 16, lb, DARK)
    // The dark column below the corner of the upper floors.
    ctx.plaster.box(soola, 0.15, 0.85, low - 0.4, top, -0.85, -0.15, DARK, { back: true })
    ctx.colliders.push({ ring: [[0.15, -0.15], [0.15, -0.85], [0.85, -0.85], [0.85, -0.15]].map(([s, d]) => soola.at(s, 0, d)).map(([x, , z]) => [x, z]).toSorted(clockwise(soola.at(0.5, 0, -0.5))) })
    // Cheeks at both ends of the part that stands back.
    face(ctx.plaster, wallOf([ring[SOOLA], foot[SOOLA]], 0), 0, BACK, low - 0.4, top, BROWN)
    face(ctx.plaster, wallOf([foot[TURU + 1], ring[TURU + 1]], 0), 0, BACK, low - 0.4, top, DARK)
    ctx.colliders.push({ from: ring[TURU + 1], to: foot[TURU + 1], r: 0.05 })
  }

  /** Stairs of the hall, as flat shapes on the glass. */
  function stairs(wall, s0, s1) {
    const n = [wall.n[0], 0, wall.n[1]]
    const steps = 9
    const [dx, dy] = [(s1 - s0) / steps, 2.7 / steps]
    const at = (s, y, d = 0.03) => wall.at(s, base + y, d)
    ctx.paint.poly([at(s0, 0.25, 0.02), at(s0 + 0.35, 0.25, 0.02), at(s1, 2.8, 0.02), at(s1, 3.1, 0.02)], n, PALE)
    if (!far) for (let k = 0; k < steps; k++) ctx.paint.poly([at(s0 + k * dx, 0.3 + k * dy), at(s0 + (k + 1) * dx, 0.3 + (k + 1) * dy), at(s0 + k * dx, 0.3 + (k + 1) * dy)], n, STEEL)
    ctx.paint.poly([at(s0, 1.25), at(s0, 1.32), at(s1 - 0.9, 3.2), at(s1 - 0.8, 3.2)], n, STEEL)
  }

  /** Brown block that stands 1 m in front of the glass. Its round windows are between the floors, as on a staircase. */
  function stairPart() {
    const wall = mirrored(walls[STAIR])
    const L = wall.length
    const step = walls[STEP]
    face(ctx.plaster, step, 0, step.length, low - 0.4, roof, PALE)
    face(ctx.plaster, wall, 0, L, low - 0.4, base + BROWN_TOP, BROWN)
    face(ctx.paint, wall, 0, L, base + BROWN_TOP, roof, BAND)
    office(wall, 0.9, 2.7, base + 14.9, base + 16.5)
    office(wall, 2.9, 3.4, base + 14.9, base + 16.5)
    for (const y of [7, 10.35]) {
      const at = { s: 3.9, y: base + y }
      if (!far) disc(ctx.metal, wall, { ...at, r: 0.92, inner: 0.8, d: 0.05, colour: FRAME })
      disc(ctx.glow, wall, { ...at, r: 0.8, d: 0.03, colour: [0.95, 0.8, 0.4], parts: far ? 12 : 24 })
      ctx.metal.box(wall, 3.1, 4.7, at.y - 0.03, at.y + 0.03, 0, 0.06, FRAME)
      ctx.field.add(...wall.at(3.9, at.y, 1.2), '#ffe6a8', 4, 5)
    }
    glass(ctx, wall, 1, 2.8, base + 0.4, base + 2.5, plainSeed(random, false) + OFFICE, 0.7, 0.02)
    glass(ctx, wall, 1, 2.8, base + 2.62, base + 3.1, plainSeed(random, false) + OFFICE, 0.7, 0.02)
    frame(wall, 1, 2.8, base + 0.4, base + 3.1)
    ctx.metal.box(wall, 1.87, 1.93, base + 0.4, base + 2.5, 0, 0.07, FRAME)
    ctx.metal.box(wall, 1, 2.8, base + 2.5, base + 2.62, 0, 0.08, FRAME)
    for (const s of [4.6, 6.2]) {
      ctx.glow.box(wall, s - 0.12, s + 0.12, base + 3.35, base + 3.42, 0, 0.2, WHITE)
      ctx.field.add(...wall.at(s, base + 2.9, 0.6), '#fff0d8', 5, 6)
    }
  }

  /** Walls with separate windows on five floors. */
  function plain(wall, colour, lit) {
    const L = wall.length
    face(ctx.plaster, wall, 0, L, low - 0.4, roof, colour)
    const count = Math.floor(L / 2.6)
    for (let k = 0; k < count; k++) for (let floor = 0; floor < 5; floor++) {
      const s = ((k + 0.5) * L) / count
      const y = base + SILL + (floor - 1) * FLOOR
      office(wall, s - 0.55, s + 0.55, y, y + PANE, random() < lit)
    }
  }

  function roofs() {
    flatRoof(ctx, ring, roof, BAND, { rim: 0.3, over: 0.06 })
    for (const { ring: points, top } of UPPER) {
      const outline = area(points) > 0 ? points : points.toReversed()
      outline.forEach((_, i) => {
        const wall = wallOf(outline, i)
        face(ctx.plaster, wall, 0, wall.length, roof, base + top - 0.3, GREY)
      })
      flatRoof(ctx, outline, base + top - 0.3, GREY, { rim: 0.3, over: 0.05 })
    }
  }

  /** The name with its round sign, read from the street. `s` is the end of the name beside the sign. */
  function name(wall, { from, to, y, height, r, gap, d, depth }) {
    const way = Math.sign(to - from)
    lettering(ctx.glow, wall, 'Swedbank', { s: (from + to) / 2, y, height, width: Math.abs(to - from), weight: 0.17, gap: 0.3, d, depth, colour: RED, font: BRAND, sides: !far, back: true })
    const at = { s: to + way * (gap + r), y: y + height * 0.5 }
    const back = flipped({ ...wall, n: wall.n.map((v) => -v), at: (s, h, e = 0) => wall.at(s, h, -e) })
    disc(ctx.glow, wall, { ...at, r, d: d + depth, colour: SUN, parts: far ? 12 : 28 })
    disc(ctx.glow, back, { s: -at.s, y: at.y, r, d: -d, colour: SUN, parts: far ? 12 : 28 })
    if (far) return at.s
    for (const [k, size] of [[0.62, 0.5], [0.42, 0.75], [0.2, 0.55]]) disc(ctx.glow, wall, { s: at.s, y: at.y - r * 0.55, r: r * k * 1.3, inner: r * k * 1.3 - 0.05 * r, from: 90 - 80 * size, to: 90 + 80 * size, d: d + depth + 0.01, colour: RAY })
    // The rim of the round sign.
    for (let k = 0; k < 28; k++) {
      const [p, q] = [k, k + 1].map((i) => (i / 28) * Math.PI * 2)
      const point = (a, e) => wall.at(at.s + Math.cos(a) * r, at.y + Math.sin(a) * r, e)
      const m = (p + q) / 2
      ctx.glow.poly([point(p, d), point(q, d), point(q, d + depth), point(p, d + depth)], [wall.r[0] * Math.cos(m), Math.sin(m), wall.r[1] * Math.cos(m)], SUN)
    }
    return at.s
  }

  function signs() {
    const large = { y: base + ROOF + 0.75, height: 1.4, r: 1.05, gap: 0.25, d: -0.45, depth: 0.2 }
    const small = { y: base + 3.85, height: 0.55, r: 0.45, gap: 0.12, d: 0.08, depth: 0.08 }
    const L = turu.length
    for (const [wall, from, to] of [[soola, 0.8, 7.6], [turu, L - 1.2, L - 8]]) {
      const end = name(wall, { ...large, from, to })
      for (let k = 0; k <= 4; k++) {
        const s = from + ((end - from) * k) / 4
        ctx.metal.box(wall, s - 0.04, s + 0.04, roof - 0.1, large.y + 0.2, -0.5, -0.42, STEEL, { back: true })
      }
      ctx.metal.box(wall, Math.min(from, end), Math.max(from, end), large.y - 0.06, large.y + 0.02, -0.5, -0.42, STEEL, { back: true })
      ctx.field.add(...wall.at((from + to) / 2, large.y + 0.6, 1.2), '#ff5a20', 7, 9)
    }
    name(soola, { ...small, from: 1.6, to: 5 })
    name(turu, { ...small, from: L - 2.6, to: L - 6 })
  }

  /** Strings of fairy lights that hang between two bar lamps. `c` is the distance of the middle from the corner. */
  function lightCurtain(c) {
    const [y0, y1, half] = [base + 10.5, base + 16.9, 0.42]
    for (const y of [y0 - 0.12, y1]) ctx.glow.box(soola, c - half - 0.1, c + half + 0.1, y, y + 0.12, 0.05, 0.42, WHITE, { back: true })
    for (let k = 0; k < 7; k++) {
      const s = c - half + (k / 6) * 2 * half
      ctx.bulbs.line([soola.at(s, y0 + 0.1 + random() * 0.15, 0.24), soola.at(s, y1, 0.24)], 0.17 + 0.05 * random(), FAIRY, 0.035, 0.3)
    }
    for (const y of [y0 + 1.5, y1 - 1.5]) ctx.field.add(...soola.at(c, y, 1), '#ffc878', 6, 7)
  }
}

/** A wall with positions from its other end. */
function mirrored(wall) {
  const turned = flipped(wall)
  return { ...turned, at: (s, y, d = 0) => turned.at(s - wall.length, y, d) }
}

/** Order around a middle, which gives a ring the direction of the outlines on the map. */
const clockwise = ([mx, , mz]) => ([a, b], [c, d]) => Math.atan2(b - mz, a - mx) - Math.atan2(d - mz, c - mx)
