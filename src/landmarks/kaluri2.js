import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { face, footing, sign } from './parts/building.js'
import { fromLeft } from './parts/frames.js'
import { lettering } from './parts/lettering.js'
import { along, ribbon } from './parts/ribbon.js'
import { disc, inset } from './parts/shapes.js'
import { streetPlate } from './parts/streetPlate.js'
import { STREET } from './parts/streetFont.js'

// Offices beside Hotel Tartu: two wings of rusty steel plates with long rows of dark glass. The end towards Soola
// street has over a hundred small windows. The roof line is from the survey data. Rows, plates and names are from
// street photos of 2018 to 2022 and the evening photos of 2026. The upper rows behind the hotel are a guess.
export const ids = [30235223]

const SURVEY_BASE = -5.36
/** Bottom of the first row of glass, height of the glass, and distance from row to row, above the pavement. */
const ROW = { first: 4.3, glass: 2.65, step: 3.55, count: 5 }
const SOFFIT = 3.7
const PILLAR = 0.55

const STEEL = rgb('#7a3a24')
const EDGE = rgb('#5e2c1c')
const UNDER = rgb('#3c2219')
const DARK = rgb('#1d2326')
const HOLE = rgb('#26363f')
const WHITE = [1.15, 1.2, 1.2]
const COLD = [0.75, 1.1, 1.35]
const BLUE = [0.03, 0.12, 1.5]
const GREEN = [0.05, 0.9, 0.45]

const rowAt = (i) => ROW.first + i * ROW.step

export function build(ctx, site) {
  const { far } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  // Heights below are above the pavement, and the survey counts from its own base.
  const lift = SURVEY_BASE - base
  const y = (h) => base + h
  const down = [0, -1, 0]
  // Corner 5 lies on a straight wall.
  const ring = site.ring.filter((_, i) => i !== 5)
  const [NW, NE, STEP_N, SIDE, HOTEL, SE, SW_SOUTH, STEP_S, SW] = ring.keys()
  const walls = ring.map((_, i) => fromLeft(wallOf(ring, i)))
  const roofLine = (points) => along(points.map(([s, h]) => [s, h + lift]))
  const tops = {
    [SW]: roofLine([[0, 23.2], [7.1, 21.7], [17.7, 21.1], [27.5, 22.4]]),
    [SW_SOUTH]: roofLine([[0, 23.2], [16.8, 23.2]]),
    [SE]: roofLine([[0, 23.2], [4.7, 21.8], [10.9, 21.8]]),
    [HOTEL]: roofLine([[0, 21.8], [17.8, 21.5]]),
    [SIDE]: roofLine([[0, 21.5], [5.4, 22.1]]),
    [STEP_N]: roofLine([[0, 22.1], [2.6, 22]]),
    [NE]: roofLine([[0, 22], [6.9, 21.1], [17.2, 21.7], [25, 23.3]]),
    [NW]: roofLine([[0, 23.3], [16.5, 23.2]]),
    [STEP_S]: roofLine([[0, 23.2], [2.1, 23.2]]),
  }
  const foot = inset(ring, ring.map((_, i) => ({ [NW]: 2, [SE]: 1.4, [SW]: 1.6, [SW_SOUTH]: 1.6 })[i] ?? 0))

  ctx.colliders.push({ ring: foot }, { ring, y0: y(SOFFIT) })
  groundFloor()
  front(SW, { lamps: true, lit: 0.5 })
  front(SW_SOUTH, { lamps: true, lit: 0.4 })
  front(NE, { strip: true, lit: 0.6 })
  front(HOTEL, { from: 1.6, rows: [3, 4], lit: 0.3 })
  corner()
  for (const i of [STEP_N, SIDE, STEP_S]) sheet(i, 0, walls[i].length, SOFFIT, tops[i])
  endWithWindows()
  holes()
  roof()
  names()

  /** Steel from a height up to another one or to the roof line. */
  function sheet(i, s0, s1, h0, top, d = 0) {
    const wall = walls[i]
    const line = typeof top === 'number' ? () => top : top
    // A roof line with bends needs one piece for each straight part.
    const cuts = [s0, ...(typeof top === 'number' ? [] : [7.1, 17.7, 6.9, 17.2, 4.7].filter((s) => s > s0 && s < s1).toSorted((a, b) => a - b)), s1]
    for (let k = 1; k < cuts.length; k++) {
      const [a, b] = [cuts[k - 1], cuts[k]]
      ctx.plaster.poly([wall.at(a, y(h0), d), wall.at(b, y(h0), d), wall.at(b, y(line(b)), d), wall.at(a, y(line(a)), d)], [wall.n[0], 0, wall.n[1]], STEEL)
    }
  }

  /** Rows of glass over the whole wall. The steel between them stands a little in front of the glass. */
  function front(i, { from = 0, rows = [0, 1, 2, 3, 4], ...look }) {
    const wall = walls[i]
    const L = wall.length
    const end = 0.35
    const band = (h0, h1) => ctx.plaster.box(wall, from, L, y(h0), y(h1), 0, far ? 0.02 : 0.14, STEEL)
    const start = rowAt(rows[0])
    if (rows[0] === 0) band(SOFFIT, start)
    else sheet(i, from, L, SOFFIT, start)
    const roofAt = (s) => tops[i](s)
    for (const k of rows) {
      const last = k === ROW.count - 1
      const h0 = rowAt(k)
      const top = last ? (s) => y(roofAt(s) - 0.7) : y(h0 + ROW.glass)
      ribbon(ctx, wall, { s0: from + end, s1: L - end, y0: y(h0), top, bay: 1.35, random, office: true, levels: [0.3, 0.8], run: 5, far, ...look })
      if (last) edge(i, from, L)
      else band(h0 + ROW.glass, h0 + ROW.step)
      for (const [a, b] of [[from, from + end], [L - end, L]]) sheet(i, a, b, h0, last ? tops[i] : h0 + ROW.glass, 0.02)
    }
  }

  /** The last band below the roof. */
  function edge(i, s0, s1) {
    const wall = walls[i]
    const n = [wall.n[0], 0, wall.n[1]]
    const cuts = [s0, ...[7.1, 17.7, 6.9, 17.2, 4.7].filter((s) => s > s0 && s < s1).toSorted((a, b) => a - b), s1]
    const line = tops[i]
    for (let k = 1; k < cuts.length; k++) {
      const [a, b] = [cuts[k - 1], cuts[k]]
      ctx.plaster.poly([wall.at(a, y(line(a) - 0.7), 0.14), wall.at(b, y(line(b) - 0.7), 0.14), wall.at(b, y(line(b)), 0.14), wall.at(a, y(line(a)), 0.14)], n, STEEL)
      ctx.snow.poly([wall.at(a, y(line(a)), 0.14), wall.at(b, y(line(b)), 0.14), wall.at(b, y(line(b)), -0.3), wall.at(a, y(line(a)), -0.3)], [0, 1, 0], SNOW)
      ctx.plaster.poly([wall.at(a, y(line(a) - 0.7), 0), wall.at(b, y(line(b) - 0.7), 0), wall.at(b, y(line(b) - 0.7), 0.14), wall.at(a, y(line(a) - 0.7), 0.14)], down, EDGE)
    }
  }

  function groundFloor() {
    ctx.plaster.concave(ring.map(([x, z]) => [x, y(SOFFIT), z]), down, UNDER)
    foot.forEach((_, i) => {
      const wall = fromLeft(wallOf(foot, i))
      if (![NW, SE, SW, SW_SOUTH, NE].includes(i)) return face(ctx.plaster, wall, 0, wall.length, low - 0.3, y(SOFFIT), STEEL)
      face(ctx.plaster, wall, 0, wall.length, low - 0.3, y(0.15), DARK)
      ribbon(ctx, wall, { s0: 0, s1: wall.length, y0: y(0.15), top: y(SOFFIT - 0.35), bay: 1.8, random, office: true, lit: i === SW ? 0.8 : 0.45, levels: [0.45, 0.9], run: 6, far })
      face(ctx.plaster, wall, 0, wall.length, y(SOFFIT - 0.35), y(SOFFIT), DARK)
      if ([SW, SW_SOUTH, NW].includes(i)) for (let s = 4; s < wall.length; s += 9) ctx.field.add(...wall.at(s, y(3.1), 0.9), '#ffe3bd', 9, 9)
    })
    // Square pillars carry the upper floors above the pavement.
    for (const [i, places] of [[SW, [0.4, 5.8, 11.2, 16.6, 22, 27.1]], [SW_SOUTH, [2.6, 7.4, 12.2, 16.4]], [NW, [0.4, 5.7, 11]]]) {
      for (const s of places) {
        const half = PILLAR / 2
        ctx.plaster.box(walls[i], s - half, s + half, low - 0.3, y(SOFFIT), -PILLAR - 0.05, -0.05, STEEL, { back: true })
        const [x, , z] = walls[i].at(s, 0, -0.05 - half)
        ctx.colliders.push({ x, z, r: half })
      }
    }
  }

  /** Windows at the corner beside the hotel go round it on every floor. */
  function corner() {
    const [end, side] = [walls[SE], walls[HOTEL]]
    for (let k = 0; k < ROW.count; k++) {
      const h = rowAt(k)
      const top = Math.min(h + ROW.glass, tops[HOTEL](0) - 0.6)
      for (const [wall, s0, s1] of [[end, end.length - 1.5, end.length], [side, 0, 1.6]]) {
        ribbon(ctx, wall, { s0, s1, y0: y(h), top: y(top), bay: 1.6, random, office: true, lit: 0.4, far })
      }
      const next = k === ROW.count - 1 ? null : rowAt(k + 1)
      sheet(SE, end.length - 1.5, end.length, top, next ?? tops[SE])
      sheet(HOTEL, 0, 1.6, top, next ?? tops[HOTEL])
    }
    sheet(SE, end.length - 1.5, end.length, SOFFIT, rowAt(0))
    sheet(HOTEL, 0, 1.6, SOFFIT, rowAt(0))
  }

  /** The end towards Väike-Turu street: windows on the left, plain steel, and an open balcony at the top. */
  function endWithWindows() {
    const wall = walls[SE]
    const [a, b, L] = [0.35, 5.2, wall.length]
    sheet(SE, b, L - 1.5, SOFFIT, tops[SE])
    sheet(SE, 0, a, SOFFIT, tops[SE])
    sheet(SE, a, b, SOFFIT, rowAt(0))
    for (let k = 0; k < ROW.count - 1; k++) {
      ribbon(ctx, wall, { s0: a, s1: b, y0: y(rowAt(k)), top: y(rowAt(k) + ROW.glass), bay: 1.2, random, office: true, lit: 0.45, lamps: true, far })
      sheet(SE, a, b, rowAt(k) + ROW.glass, rowAt(k + 1))
    }
    const [h, depth] = [rowAt(ROW.count - 1), 2.2]
    const [p, q] = [tops[SE](a) - 0.75, tops[SE](b) - 0.75]
    const at = (s, v, d) => wall.at(s, y(v), d)
    ctx.plaster.poly([at(a, p, 0), at(b, q, 0), at(b, tops[SE](b), 0), at(4.7, tops[SE](4.7), 0), at(a, tops[SE](a), 0)], [wall.n[0], 0, wall.n[1]], STEEL)
    ctx.plaster.poly([at(a, p, 0), at(b, q, 0), at(b, q, -depth), at(a, p, -depth)], down, UNDER)
    ctx.snow.poly([at(a, h, 0), at(b, h, 0), at(b, h, -depth), at(a, h, -depth)], [0, 1, 0], SNOW)
    for (const [s, v, way] of [[a, p, 1], [b, q, -1]]) ctx.plaster.poly([at(s, h, 0), at(s, v, 0), at(s, v, -depth), at(s, h, -depth)], [wall.r[0] * way, 0, wall.r[1] * way], UNDER)
    ribbon(ctx, wall, { s0: a, s1: b, y0: y(h), top: along([[a, y(p)], [b, y(q)]]), d: -depth, bay: 1.2, random, office: true, lit: 0.7, far })
    ctx.metal.box(wall, a, b, y(h + 1), y(h + 1.06), -0.1, -0.04, DARK, { back: true })
  }

  /** Small slanted windows all over the end towards Soola street. A few of them are lit. */
  function holes() {
    const wall = walls[NW]
    sheet(NW, 0, wall.length, SOFFIT, tops[NW])
    const n = [wall.n[0], 0, wall.n[1]]
    const [across, up] = [15, 19]
    for (let i = 0; i < across; i++) for (let k = 0; k < up; k++) {
      const [keep, u, v, high, light] = [random(), random(), random(), random(), random()]
      if (keep > 0.5) continue
      const [w, h] = [0.34, 0.3 + high * 0.5]
      const s = 0.9 + ((wall.length - 2) * (i + 0.15 + u * 0.6)) / across
      const b = SOFFIT + 0.7 + ((tops[NW](s) - SOFFIT - 1.8) * (k + v * 0.5)) / up
      const quad = [[s, b], [s + w, b], [s + w + h * 0.25, b + h], [s + h * 0.25, b + h]].map(([a, c]) => wall.at(a, y(c), far ? 0.05 : 0.02))
      if (light < 0.13) ctx.glow.poly(quad, n, WHITE.map((c) => c * (0.3 + light)))
      else ctx.metal.poly(quad, n, HOLE)
    }
  }

  function roof() {
    const point = (i, h) => [ring[i][0], y(h + lift) - 0.12, ring[i][1]]
    const between = (wall, s, h) => {
      const [x, , z] = wall.at(s, 0, 0)
      return [x, y(h + lift) - 0.12, z]
    }
    ctx.snow.concave([point(NW, 23.2), point(NE, 23.3), between(walls[NE], 17.2, 21.7), between(walls[NE], 6.9, 21.1), point(STEP_N, 22), point(SIDE, 22.1), point(STEP_S, 22.4), point(SW, 22.4), between(walls[SW], 17.7, 21.1), between(walls[SW], 7.1, 21.7)], [0, 1, 0], SNOW)
    ctx.snow.concave([point(SIDE, 22.1), point(HOTEL, 21.5), point(SE, 21.8), between(walls[SE], 4.7, 21.8), point(SW_SOUTH, 23.2), point(STEP_S, 23.2)], [0, 1, 0], SNOW)
    // The south wing is higher where the two roofs meet.
    const joint = fromLeft(wallOf([ring[STEP_S], ring[SIDE]], 0))
    for (const way of [1, -1]) ctx.plaster.poly([joint.at(0, y(21 + lift)), joint.at(joint.length, y(21 + lift)), joint.at(joint.length, y(23.2 + lift)), joint.at(0, y(23.2 + lift))], [joint.n[0] * way, 0, joint.n[1] * way], EDGE)
    const box = [[588.8, 306.5], [591.5, 304.5], [592.8, 306.3], [590.1, 308.2]]
    box.forEach((_, i) => face(ctx.plaster, wallOf(box, i), 0, wallOf(box, i).length, y(20.8 + lift), y(23.8 + lift), DARK))
    ctx.snow.poly(box.map(([x, z]) => [x, y(23.8 + lift), z]), [0, 1, 0], SNOW)
    if (far) return
    const [x, , z] = walls[SW].at(27.2, 0, -1)
    ctx.metal.add(new THREE.CylinderGeometry(0.03, 0.06, 6, 5, 1, true), new THREE.Matrix4().makeTranslation(x, y(24.5), z), DARK)
  }

  /** The names stand on the steel between the rows and above the roof. */
  function names() {
    const [left, right] = [walls[SW], walls[SW_SOUTH]]
    const write = (wall, text, s0, s1, h, height, colour, weight = 0.17, d = 0.2) => lettering(ctx.glow, wall, text, { s: (s0 + s1) / 2, y: y(h), height, width: s1 - s0, weight, d, depth: 0.06, colour, font: STREET, sides: false, back: d < 0 })
    const bandBelow = (row) => rowAt(row) - 0.86
    ctx.glow.box(left, 1, 2.1, y(bandBelow(2) - 0.1), y(bandBelow(2) + 0.95), 0.15, 0.24, WHITE)
    write(left, 'FINTECH MARKET', 2.4, 8.6, bandBelow(2), 0.72, WHITE)
    // The evening photo is too blurred to read these two names, so plain blocks stand for their letters.
    sign(ctx, left, { s: 3.1, y: y(bandBelow(3)), height: 0.75, count: 6, gap: 0.12, d: 0.16, glow: COLD })
    sign(ctx, left, { s: 4.6, y: y(bandBelow(4) + 0.15), height: 0.55, count: 7, gap: 0.75, d: 0.16, glow: WHITE.map((c) => c * 0.8) })
    write(left, 'Luminor', 14, 17.4, SOFFIT + 0.08, 0.42, WHITE, 0.14)
    const over = (wall, s, height, i) => tops[i](s) + height
    write(left, 'Luminor', 14, 19.6, over(left, 17, 0.35, SW), 1.15, WHITE, 0.16, -0.4)
    write(right, 'KPMG', 2.2, 5.4, over(right, 3, 0.35, SW_SOUTH), 1.05, BLUE, 0.22, -0.4)
    for (const [s, colour, d] of [[7.2, GREEN, -0.36], [8.1, [0.05, 0.4, 1.1], -0.345]]) disc(ctx.glow, right, { s, y: y(tops[SW_SOUTH](s) + 0.95), r: 0.55, inner: 0.3, d, colour, parts: far ? 10 : 20 })
    write(right, 'Travel', 9, 11.4, over(right, 9, 0.5, SW_SOUTH), 0.85, WHITE, 0.14, -0.4)
    write(right, 'ZEBRA AUTOKOOL', 3.4, 8.8, SOFFIT + 0.08, 0.42, WHITE, 0.15)
    if (!far) streetPlate(ctx, { ...left, at: (s, h, d) => left.at(s, h, d + 0.14) }, 'Kaluri', 1, y(SOFFIT + 0.2))
    ctx.field.add(...left.at(5, y(13), 2), '#dfeeff', 7, 12)
  }
}
