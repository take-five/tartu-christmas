import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flat, flatRoof, pane, punched } from './parts/building.js'
import { lettering } from './parts/lettering.js'

// Hotel from 1964 with two wings and a white curved canopy above wide steps. The front follows an evening
// photo. The back is a guess. Heights are scene heights, because the ground is 1 m lower at the south wing.
export const ids = [30233422]
/** South wing with the cafe, and north wing. Both start with the front edge. */
const SOUTH = [[594.8, 306.2], [614.8, 288.5], [622.9, 297.6], [602.6, 315.2]]
const NORTH = [[616.45, 290.4], [646.9, 268.9], [654.7, 277.3], [627.3, 299.9], [624.2, 296.5]]
const ENTRANCE = [[614, 289.7], [611.5, 286.7], [617.2, 281.8], [621.6, 286.8]]
const [SOUTH_ROOF, NORTH_ROOF] = [10, 11.6]
const TERRACE = -3.35
/** Measured from the front of the south wing: ends of the steps along it, and the distances of the foot and the top step. */
const STEPS = { s0: -12.8, s1: 2.2, foot: 11, top: 8.6, count: 6 }
const POSTS = [-12.1, -4.9, 1.6]

const GREY = rgb('#b6b2ab')
const SLAT = rgb('#b87850')
const OAK = rgb('#d6a868')
const DARK = rgb('#24282c')
const WHITE = rgb('#e6e3da')
const STONE = rgb('#b5b0a5')
const RISER = rgb('#8a857b')
const CARPET = rgb('#8c1420')
const FLAG = rgb('#182a5c')
const [BLUE, NIGHT, RED, PALE, LAMP] = [[0.12, 0.2, 1.7], [0.01, 0.02, 0.12], [1.3, 0.03, 0.03], [0.85, 0.85, 0.82], [2, 1.8, 1.4]]

/** Frame with s from the corner between the wings towards the cafe. d is the distance in front of the south wing. */
function front() {
  const wall = wallOf(SOUTH, 0)
  return { ...wall, r: wall.r.map((v) => -v), at: (s, y, d = 0) => wall.at(wall.length - s, y, d) }
}

const footLevel = ({ ground }) => {
  const f = front()
  return Math.min(...[0, 0.25, 0.5, 0.75, 1].map((t) => {
    const [x, , z] = f.at(STEPS.s0 + (STEPS.s1 - STEPS.s0) * t, 0, STEPS.foot)
    return ground(x, z)
  }))
}

/** People walk up the steps and stand below the canopy. */
export function deck(site) {
  const f = front()
  const foot = footLevel(site)
  const ring = [[STEPS.s0, STEPS.foot], [STEPS.s0, -4], [STEPS.s1, -4], [STEPS.s1, STEPS.foot]].map(([s, d]) => {
    const [x, , z] = f.at(s, 0, d)
    return [x, z]
  })
  const [ox, , oz] = f.at(0, 0, 0)
  return {
    ring,
    height: (x, z) => {
      const d = (x - ox) * f.n[0] + (z - oz) * f.n[1]
      return foot + (TERRACE - foot) * Math.max(0, Math.min(1, (STEPS.foot - d) / (STEPS.foot - STEPS.top)))
    },
  }
}

export function build(ctx, site) {
  const { far, ground } = site
  const random = rng(ids[0])
  const f = front()
  const foot = footLevel(site)
  const low = Math.min(...site.ring.map(([x, z]) => ground(x, z))) - 0.6
  const n = [f.n[0], 0, f.n[1]]
  const r = [f.r[0], 0, f.r[1]]
  for (const ring of [SOUTH, NORTH, ENTRANCE]) ctx.colliders.push({ ring })

  southWing()
  northWing()
  entrance()
  steps()
  canopy()
  signs()

  /** Wide windows in one floor. */
  function windows(wall, { s0, s1, top, height, bay, width, lit = 0.3 }) {
    punched(ctx, wall, { s0, s1, y0: top - height - 0.7, y1: top + 0.7, floors: 1, bay, width, height, sill: 0.7, random, lit, levels: [0.3, 0.85], colour: GREY, frame: DARK, far })
    if (!far) for (let k = 0, count = Math.floor((s1 - s0) / bay), step = (s1 - s0) / count; k < count; k++) ctx.metal.box(wall, s0 + (k + 0.62) * step - 0.03, s0 + (k + 0.62) * step + 0.03, top - height, top, 0, 0.07, DARK)
  }

  function slats(wall, s0, s1, y0, y1, colour, d = 0.1) {
    ctx.wood.box(wall, s0, s1, y0, y1, 0, d, colour)
    if (!far) for (let s = s0 + 0.15; s < s1; s += 0.3) ctx.wood.box(wall, s, s + 0.1, y0, y1, d, d + 0.06, colour)
  }

  function southWing() {
    SOUTH.forEach((_, i) => {
      const wall = wallOf(SOUTH, i)
      const L = wall.length
      face(ctx.plaster, wall, 0, L, low, SOUTH_ROOF - 0.3, GREY)
      if (i === 1) return
      const cafe = i === 0
      for (const top of [8.7, 5.75, 2.8, -0.15]) windows(wall, { s0: 0.4, s1: L - 0.4, top, height: 1.35, bay: 3.1, width: 1.8 })
      if (!cafe) return
      // Boards between some of the windows.
      for (const [y, a, b] of [[6, 5, 14], [3.05, 3, 12], [0.1, 1, 9]]) slats(wall, a, b, y, y + 0.95, OAK)
      curtain(ctx, wall, { s0: 0.6, s1: L - 7.6, y0: -4.75, y1: -2.1, floors: 1, spandrel: 0, bay: 2, random, lit: 1, levels: [0.7, 1], run: 6, colour: DARK, far, d: 0.03 })
      ctx.metal.box(wall, 0, L - 7.4, -2.05, -1.8, 0, 1, DARK)
      ctx.snow.box(wall, 0, L - 7.4, -1.8, -1.74, 0, 0.95, SNOW)
      for (const s of [3, 9, 15]) ctx.field.add(...wall.at(s, -2.8, 1.8), '#ffd9a0', 11, 10)
      ctx.field.add(...wall.at(12, 3, 7), '#cfd8ff', 26, 17)
    })
    flatRoof(ctx, SOUTH, SOUTH_ROOF - 0.3, GREY, { rim: 0.3 })
  }

  function northWing() {
    NORTH.forEach((_, i) => {
      const wall = wallOf(NORTH, i)
      const L = wall.length
      face(ctx.plaster, wall, 0, L, low, NORTH_ROOF - 0.3, GREY)
      if (i > 2) return
      for (const top of [10, 7.1, 4.2, 1.3, -1.5]) windows(wall, { s0: 0.4, s1: L - 0.4, top, height: 1.35, bay: 3.7, width: 2.2 })
      // Reddish boards go around the front between the floors.
      if (i < 2) for (const y of [7.4, 1.6, -1.2]) slats(wall, 0, L, y, y + 1, SLAT)
      if (i === 0) for (const s of [9, 20]) ctx.field.add(...wall.at(s, 3.5, 7), '#cfd8ff', 26, 17)
    })
    flatRoof(ctx, NORTH, NORTH_ROOF - 0.3, GREY, { rim: 0.3 })
  }

  /** Low hall with glass doors between walls of light boards. */
  function entrance() {
    ENTRANCE.slice(0, 3).forEach((_, i) => {
      const wall = wallOf(ENTRANCE, i)
      const L = wall.length
      face(ctx.plaster, wall, 0, L, low, 0.3, OAK)
      if (i !== 1) return slats(wall, 0, L, TERRACE, 0.1, OAK, 0.06)
      slats(wall, 0, 1.2, TERRACE, 0.1, OAK, 0.06)
      slats(wall, L - 1.6, L, TERRACE, 0.1, OAK, 0.06)
      slats(wall, 1.2, L - 1.6, -0.95, 0.1, OAK, 0.06)
      curtain(ctx, wall, { s0: 1.2, s1: L - 1.6, y0: TERRACE, y1: -0.95, floors: 1, spandrel: 0, bay: 1.2, random, lit: 1, levels: [0.8, 1], run: 8, colour: DARK, far, d: 0.03 })
      ctx.field.add(...wall.at(L / 2, -1.2, 1.6), '#ffd79c', 7, 10)
    })
    flat(ctx.snow, ENTRANCE, 0.3, SNOW)
    // The lit hall goes on behind the boards on the left.
    const wall = wallOf(NORTH, 0)
    pane(ctx, wall, 7.5, 17, TERRACE + 0.6, TERRACE + 1.9, 0.9, 0.7, 0.06)
  }

  function steps() {
    const { s0, s1, foot: d1, top: d0, count } = STEPS
    const box = (builder, a, b, y0, y1, e0, e1, colour) => builder.box(f, a, b, y0, y1, e0, e1, colour, { back: true })
    const rise = (TERRACE - foot) / count
    const tread = (d1 - d0) / (count - 1)
    // The highest step is the terrace. Its floor goes back to the walls.
    for (let k = 0; k < count; k++) {
      const [y, d] = [TERRACE - k * rise, d0 + k * tread]
      const back = k ? d - tread : -4
      ctx.plaster.poly([[s0, back], [s1, back], [s1, d], [s0, d]].map(([s, e]) => f.at(s, y, e)), [0, 1, 0], STONE)
      ctx.plaster.poly([[s0, y - rise - 0.1], [s1, y - rise - 0.1], [s1, y], [s0, y]].map(([s, h]) => f.at(s, h, d)), n, RISER)
      const [c0, c1] = [-4.4, 0.2]
      ctx.fabric.poly([[c0, back], [c1, back], [c1, d + 0.02], [c0, d + 0.02]].map(([s, e]) => f.at(s, y + 0.015, Math.max(e, 3.5))), [0, 1, 0], CARPET)
      ctx.fabric.poly([[c0, y - rise], [c1, y - rise], [c1, y + 0.015], [c0, y + 0.015]].map(([s, h]) => f.at(s, h, d + 0.015)), n, CARPET)
    }
    for (const [a, b] of [[s0 - 0.35, s0], [s1, s1 + 0.35]]) {
      box(ctx.plaster, a, b, low, TERRACE + 0.12, 0, d1 + 0.1, STONE)
      box(ctx.snow, a, b, TERRACE + 0.12, TERRACE + 0.18, 0, d1 + 0.1, SNOW)
    }
    for (const s of [s0 - 0.17, s1 + 0.17]) wallCollider(s, 0, s, d1)
    ramp(s0 - 0.35, s0 - 1.9)
  }

  function wallCollider(s0, d0, s1, d1) {
    const [a, b] = [f.at(s0, 0, d0), f.at(s1, 0, d1)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.15 })
  }

  /** Ramp for wheelchairs with a rail. It is narrow, and the player goes up the steps instead. */
  function ramp(s1, s0) {
    const [d0, d1] = [4, 12.5]
    const y = (d) => TERRACE + (foot - TERRACE) * ((d - d0) / (d1 - d0))
    const quad = (points, normal, builder, colour) => builder.poly(points.map((p) => f.at(...p)), normal, colour)
    quad([[s0, y(d0), d0], [s1, y(d0), d0], [s1, y(d1), d1], [s0, y(d1), d1]], [0, 1, 0], ctx.snow, SNOW)
    quad([[s0, low, d0], [s0, low, d1], [s0, y(d1), d1], [s0, y(d0), d0]], r.map((v) => -v), ctx.plaster, STONE)
    quad([[s0, low, d0], [s1, low, d0], [s1, y(d0), d0], [s0, y(d0), d0]], n.map((v) => -v), ctx.plaster, STONE)
    quad([[s0, low, d1], [s1, low, d1], [s1, y(d1), d1], [s0, y(d1), d1]], n, ctx.plaster, STONE)
    for (let d = d0; d <= d1; d += (d1 - d0) / 6) ctx.metal.box(f, s0, s0 + 0.05, y(d) - 0.1, y(d) + 1, d, d + 0.05, DARK, { back: true })
    for (const h of [0.55, 0.95]) for (const [e, sign] of [[0, -1], [0.05, 1]]) quad([[s0 + e, y(d0) + h, d0], [s0 + e, y(d1) + h, d1], [s0 + e, y(d1) + h + 0.06, d1], [s0 + e, y(d0) + h + 0.06, d0]], r.map((v) => v * sign), ctx.metal, WHITE)
    const ring = [[s0, d0], [s1, d0], [s1, d1], [s0, d1]].map(([s, d]) => f.at(s, 0, d)).map(([x, , z]) => [x, z])
    ctx.colliders.push({ ring })
  }

  /** White wing-shaped roof. Its front edge is a long curve, and both ends rise to a point. */
  function canopy() {
    const parts = far ? 10 : 30
    const [left, right] = [-16.6, 4.2]
    const at = (t) => {
      const s = left + (right - left) * t
      // The left end is longer than the right one.
      const u = t < 0.6 ? (0.6 - t) / 0.6 : (t - 0.6) / 0.4
      const y = -0.55 + 1.9 * u ** 1.7 * (t < 0.6 ? 1 : 0.7)
      const back = 3.2 + 4.8 * u ** 3
      return { s, y, top: y + 0.08 + 0.34 * (1 - u), back, out: back + (11.4 - 3.2) * Math.max(0, 1 - u ** 2.2) ** 0.8 }
    }
    for (let k = 0; k < parts; k++) {
      const [a, b] = [at(k / parts), at((k + 1) / parts)]
      const quad = (points, normal, colour, builder = ctx.plaster) => builder.poly(points.map((p) => f.at(...p)), normal, colour)
      const tilt = (a.y - b.y) / (b.s - a.s)
      const up = [r[0] * tilt, 1, r[2] * tilt]
      quad([[a.s, a.y, a.back], [b.s, b.y, b.back], [b.s, b.y, b.out], [a.s, a.y, a.out]], up.map((v) => -v), WHITE)
      quad([[a.s, a.top, a.back], [b.s, b.top, b.back], [b.s, b.top, b.out], [a.s, a.top, a.out]], up, SNOW, ctx.snow)
      const bend = (a.out - b.out) / (b.s - a.s)
      const l = Math.hypot(1, bend)
      quad([[a.s, a.y, a.out], [b.s, b.y, b.out], [b.s, b.top, b.out], [a.s, a.top, a.out]], [0, 1, 2].map((i) => (n[i] + r[i] * bend) / l), WHITE)
      quad([[a.s, a.y, a.back], [b.s, b.y, b.back], [b.s, b.top, b.back], [a.s, a.top, a.back]], n.map((v) => -v), WHITE)
    }
    for (let i = 0; i < 9; i++) for (const reach of [0.35, 0.72]) {
      const p = at(0.14 + i * 0.09)
      const d = p.back + (p.out - p.back) * reach
      ctx.glow.poly([[-0.11, -0.11], [0.11, -0.11], [0.11, 0.11], [-0.11, 0.11]].map(([u, v]) => f.at(p.s + u, p.y - 0.03, d + v)), [0, -1, 0], LAMP)
    }
    for (const s of [-12, -7.5, -3, 1]) ctx.field.add(...f.at(s, -2.4, 7.2), '#ffe6bd', 6, 12)
    for (const s of POSTS) {
      const [x, , z] = f.at(s, 0, 7.7)
      ctx.plaster.box(f, s - 0.32, s + 0.32, TERRACE, at((s - left) / (right - left)).y + 0.05, 7.55, 7.85, DARK, { back: true })
      ctx.colliders.push({ x, z, r: 0.35 })
    }
    flagpoles()
  }

  function flagpoles() {
    for (const s of [-6.2, -4.6, -3, -1.4, 0.2]) {
      ctx.metal.box(f, s - 0.04, s + 0.04, 0.2, 8.6, 5, 5.08, WHITE, { back: true })
      for (const sign of [-1, 1]) ctx.fabric.poly([[0.05, 8.4], [0.4, 8.1], [0.5, 5.4], [0.06, 5.2]].map(([u, y]) => f.at(s + u, y, 5.04)), n.map((v) => v * sign), FLAG)
    }
  }

  function signs() {
    const north = wallOf(NORTH, 0)
    const roof = NORTH_ROOF + 0.55
    const text = (wall, words, options) => lettering(ctx.glow, wall, words, { sides: !far, back: true, depth: 0.1, ...options })
    text(north, 'hotell', { s: 8.8, y: roof + 0.75, height: 0.75, width: 3.2, weight: 0.17, d: 0.1, colour: PALE })
    for (const y of [0.2, 0.45]) ctx.glow.box(north, 7.1, 10.5, roof + y, roof + y + 0.1, 0.1, 0.18, RED, { back: true })
    // A dark line on a wide blue one looks like the outline of neon tubes.
    text(north, 'TARTU', { s: 3.6, y: roof + 0.15, height: 1.35, width: 5.6, weight: 0.32, d: 0.1, colour: BLUE })
    text(north, 'TARTU', { s: 3.6, y: roof + 0.15, height: 1.35, width: 5.6, weight: 0.17, d: 0.21, depth: 0.02, colour: NIGHT, sides: false })
    for (const s of [1.2, 3.6, 6, 7.4, 10.2]) ctx.metal.box(north, s - 0.03, s + 0.03, NORTH_ROOF - 0.1, roof + 0.3, 0.02, 0.08, DARK, { back: true })

    const corner = wallOf(SOUTH, 1)
    ctx.metal.box(corner, 0.35, 1.45, 3.6, 9.6, 0, 0.18, DARK)
    for (const [a, b, y0, y1] of [[0.35, 0.42, 3.6, 9.6], [1.38, 1.45, 3.6, 9.6], [0.35, 1.45, 3.6, 3.67], [0.35, 1.45, 9.53, 9.6]]) ctx.glow.box(corner, a, b, y0, y1, 0.18, 0.24, RED)
    ;[...'hotell'].forEach((c, k) => text(corner, c, { s: 0.9, y: 8.65 - k * 0.93, height: 0.68, weight: 0.17, d: 0.18, depth: 0.05, colour: PALE, back: false }))

    const south = wallOf(SOUTH, 0)
    text(south, 'TARTU KOHVIK', { s: south.length - 16.3, y: -1.35, height: 0.5, width: 4.6, weight: 0.16, d: 0.12, colour: PALE, back: false })
  }
}
