import { SNOW } from '../city/building.js'
import { opening } from '../city/facade.js'
import { cells } from '../city/fronts/cells.js'
import { bar } from '../city/facade/windows.js'
import { addLamp } from '../city/lampPosts.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { offset } from '../geo/polygon.js'
import { rng } from '../random.js'
import { columnAt, face, pane, plainSeed } from './parts/building.js'
import { lettering } from './parts/lettering.js'
import { railing } from './parts/railing.js'

// House with flats and shops from 2013 on the corner of Raatuse and Pikk. The outline and the heights of the roofs are
// from the 3D building model. Everything else was measured with cameras fitted to that outline:
// - Pikk wall, corner, terrace, sign and colours: the photo of 2026 from the user, and Mapillary 736234463700213 of 2019
// - Brick ground floor below the corner: the same two, and Mapillary 848405729675763 of 2022
// - South wall, car port and containers: Mapillary 1569615376570782 and 517058039700818 of 2020
// - Raatuse wall: the photo of 2026, and Mapillary 693299915115650 of 2022
// - The wall to number 49 has no windows: aerial photos of Maa- ja Ruumiamet of 2022 to 2024
// Guesses: the plain wall to the yard, the depth of the car port and of the entrance, the parapets on the yard side,
// the inside of the south terrace, the posts in the windows on Raatuse, and that the pale plates give no light.
export const ids = [6586110]

const RED = rgb('#985040')
const BRICK = rgb('#40332f')
const CAP = rgb('#5d7567')
const GREEN = rgb('#64805f')
const FRAME = rgb('#22252b')
const IRON = rgb('#26282b')
const PLATE = rgb('#b9b3a4')
const DOOR = rgb('#5a564f')
const BIN = rgb('#24483a')
const SIGN = rgb('#141b72')
const WHITE = rgb('#eef0f4')
const UNDERSIDE = rgb('#3a2f2c')

/** Heights above the base of the survey, which is 0.2 m below the pavement. */
const Y = { foot: -0.4, plaster: 2.98, low: 6.7, lowEdge: 7.66, terrace: 9.5, ledge: 9.76, sideEdge: 10.3, roof: 12.35, top: 12.66 }

/** Corners of the outline: P is along Pikk, R along Raatuse, and the rest face the yard. */
const P0 = [699.5, -283.8]
const PIKK = [-0.6614, -0.75]
const R0 = [688.9, -299.4]
const R1 = [698.9, -303.9]
const [YARD0, YARD1] = [[702.9, -297.7], [701, -296.1]]
const LOW0 = [706.6, -289.9]
const LOW1 = [704.7, -288.3]
const INNER = [[699.1, -294.6], [697.6, -293.1]]

/** Place `s` metres along the wall on Pikk and `d` metres behind it. */
const onPikk = (s, d = 0) => [P0[0] + PIKK[0] * s - PIKK[1] * d, P0[1] + PIKK[1] * s + PIKK[0] * d]
const between = (a, b, metres) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1])
  return [a[0] + ((b[0] - a[0]) * metres) / l, a[1] + ((b[1] - a[1]) * metres) / l]
}

// The round corner is an arc with a radius of 1.1 m. The lower storeys leave it at 48 degrees, and the top one at 106.
const ROUND = { s: 16.2, r: 1.1 }
const arc = (a) => {
  const t = (a * Math.PI) / 180
  return onPikk(ROUND.s + Math.sin(t) * ROUND.r, ROUND.r - Math.cos(t) * ROUND.r)
}
const LEAVES = 48
const END = 106
const SOUTH = 3.36
const SCREEN = onPikk(3)
const TERRACE_END = between(R1, YARD0, 1.4)
const CORE = [[701.1, -289.1], [697.52, -286.05]]

/** Windows as [s, width, sill, height, posts, rails] on each wall. */
const ROWS = { second: [3.7, 2], third: [6.5, 2.02], fourth: [9.34, 2.03] }
/** Four windows with green panels between them. */
const GREEN_ROW = [7.48, 1.27]
const PIKK_WINDOWS = [
  ...Object.values(ROWS).map(([y, h]) => ({ s: 13.03, w: 1.43, y, h, posts: [0.5], rails: [0.5] })),
  ...[5.94, 7.57, 9.14].map((s) => ({ s, w: 0.69, y: 10.32, h: 1.23 })),
  ...[5.98, 7.08, 8.18, 9.28].flatMap((s) => [{ s, w: 0.68, y: 3.7, h: 2, rails: [0.48] }, { s, w: 0.68, y: GREEN_ROW[0], h: GREEN_ROW[1] }]),
  ...[ROWS.second, ROWS.third].map(([y, h]) => ({ s: 2.15, w: 1.4, y, h, posts: [0.5], rails: [0.5] })),
]
const CORNER_WINDOWS = [ROWS.second, ROWS.third].map(([y, h]) => ({ s: 1.02, w: 1.42, y, h, posts: [0.5], rails: [0.5] }))
const RAATUSE_WINDOWS = [4.45, 8.1].flatMap((s) => [ROWS.second, ROWS.third].map(([y, h]) => ({ s, w: 1.45, y, h, posts: [0.64], rails: [0.45] })))
const SOUTH_WINDOWS = [
  { q: 4.88, w: 0.8, y: 6.98, h: 1.56, rails: [0.36] },
  { q: 4.88, w: 0.8, y: 4.16, h: 1.58, rails: [0.36] },
  { q: 8.2, w: 1.3, y: 4.16, h: 1.58, posts: [0.5], rails: [0.36] },
]
/** Hole in the free wall in front of the terrace at the south end. */
const LOGGIA = { s: 2.05, w: 1.6, y: 9.83, h: 1.49 }

export function build(ctx, site) {
  const { far } = site
  const random = rng(site.id)
  const base = site.house?.base ?? -5.89
  const y = (h) => base + h
  const frame = (a, b) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    return { ...wallFrame(a, r, [r[1], -r[0]], base), length }
  }
  const red = surfaceValue(SURFACE.plaster, 0.35)
  const brick = surfaceValue(SURFACE.brick, 0.4)

  const steps = far ? 3 : 8
  const bend = (from, to) => Array.from({ length: steps + 1 }, (_, i) => arc(from + ((to - from) * i) / steps))
  const shared = bend(0, LEAVES)
  const upperBend = bend(LEAVES, END)
  const corner = between(shared.at(-1), onPikk(18.2, 1.67), 1.95)
  const pikk = frame(P0, shared[0])
  const south = frame(LOW0, P0)
  const raatuse = frame(R0, R1)
  const upper = frame(upperBend.at(-1), TERRACE_END)
  /** The south wall is measured from the corner on Pikk. */
  const q = (metres) => south.length - metres

  const brickWall = (wall, list) => windows(wall, { s0: 0, s1: wall.length, y0: Y.foot, y1: Y.plaster }, list, BRICK)

  ctx.plaster.surface = red
  walls()
  roofs()
  terrace()
  groundFloor()
  sign()
  street()

  /** A piece of wall with its windows. Near and far use the same seeds, because the same rooms must be lit. */
  function windows(wall, box, list, colour = RED) {
    const lit = list.map((o) => ({ ...o, seed: o.light ? plainSeed(random, false) : random(), light: o.light ?? (random() < 0.45 ? random.range(0.4, 1) : 0.015) }))
    if (far) face(ctx.plaster, wall, box.s0, box.s1, box.y0, box.y1, colour)
    for (const { o, ...cell } of cells(box, lit)) {
      if (!o) {
        if (!far) face(ctx.plaster, wall, cell.s0, cell.s1, cell.y0, cell.y1, colour)
        continue
      }
      const [l, r] = [o.s - o.w / 2, o.s + o.w / 2]
      if (!far) opening(ctx, wall, cell, o, colour, o.light, () => o.seed)
      else if (!o.blind) pane(ctx, wall, l, r, o.y, o.y + o.h, o.seed, o.light, 0.03)
      if (!far && !o.blind) sash(wall, o, l, r)
    }
  }

  function sash(wall, { w, y: b, h, posts = [], rails = [] }, l, r) {
    const put = (s0, s1, y0, y1) => bar(ctx.paint, wall, s0, s1, y0, y1, -0.2, -0.12, FRAME)
    put(l, l + 0.07, b, b + h)
    put(r - 0.07, r, b, b + h)
    put(l, r, b, b + 0.08)
    put(l, r, b + h - 0.07, b + h)
    // `posts` count from the left for a person in the street, and `s` grows to the left.
    for (const p of posts) put(r - w * p - 0.05, r - w * p + 0.05, b, b + h)
    for (const p of rails) put(l, r, b + h * p - 0.05, b + h * p + 0.05)
    ctx.paint.box(wall, l - 0.03, r + 0.03, b - 0.04, b, 0, 0.07, FRAME)
  }

  /** Faces around a bend share their normals and go on with one texture, which makes it look round. */
  function round(points, y0, y1, along = 0) {
    const [[x, z], [nx, nz]] = [shared[0], pikk.n]
    let u = x * nz - z * nx - along
    const normals = points.map((_, i) => {
      const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l]
    })
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const wall = frame(a, b)
      const from = ctx.plaster.normal.length
      const next = u - wall.length
      ctx.plaster.poly([wall.at(0, y0), wall.at(wall.length, y0), wall.at(wall.length, y1), wall.at(0, y1)], [wall.n[0], 0, wall.n[1]], RED, [[u, y(y0)], [next, y(y0)], [next, y(y1)], [u, y(y1)]])
      u = next
      ;[i - 1, i, i, i - 1].forEach((k, n) => ctx.plaster.normal.splice(from + n * 3, 3, ...normals[k]))
    }
  }

  function walls() {
    windows(pikk, { s0: 3.6, s1: pikk.length, y0: Y.plaster, y1: Y.top }, PIKK_WINDOWS.filter((o) => o.s > 3))
    windows(pikk, { s0: 0, s1: 3.6, y0: Y.plaster, y1: 9.2 }, PIKK_WINDOWS.filter((o) => o.s < 3))
    // A person sees the terrace through this hole, so it has no glass.
    const [l, r, b, t] = [LOGGIA.s - LOGGIA.w / 2, LOGGIA.s + LOGGIA.w / 2, LOGGIA.y, LOGGIA.y + LOGGIA.h]
    for (const box of [[0, l, 9.2, Y.top], [r, 3.6, 9.2, Y.top], [l, r, 9.2, b], [l, r, t, Y.top]]) face(ctx.plaster, pikk, ...box, RED)
    for (const s of [6.53, 7.63, 8.73]) face(ctx.paint, pikk, s - 0.21, s + 0.21, GREEN_ROW[0], GREEN_ROW[0] + GREEN_ROW[1], GREEN, 0.01)
    round(shared, Y.plaster, Y.top)
    round(upperBend, Y.terrace, Y.top, (ROUND.r * LEAVES * Math.PI) / 180)
    face(ctx.plaster, upper, 0, upper.length, Y.terrace, Y.top, RED)
    const facet = frame(shared.at(-1), corner)
    windows(facet, { s0: 0, s1: facet.length, y0: Y.plaster, y1: Y.ledge }, CORNER_WINDOWS)
    const last = frame(corner, R0)
    face(ctx.plaster, last, 0, last.length, Y.plaster, Y.ledge, RED)
    windows(raatuse, { s0: 0, s1: raatuse.length, y0: Y.plaster, y1: Y.ledge }, RAATUSE_WINDOWS)
    const plain = (a, b, y0, y1) => {
      const wall = frame(a, b)
      face(ctx.plaster, wall, 0, wall.length, y0, y1, RED)
    }
    plain(R1, TERRACE_END, Y.plaster, Y.ledge)
    plain(TERRACE_END, YARD0, Y.plaster, Y.top)
    plain(YARD0, YARD1, Y.plaster, Y.top)
    plain(YARD1, INNER[0], Y.low, Y.top)
    plain(INNER[0], INNER[1], Y.terrace, Y.top)
    plain(INNER[1], CORE[0], Y.terrace, Y.top)
    plain(CORE[0], CORE[1], Y.terrace, Y.top)
    plain(YARD1, LOW0, Y.plaster, Y.lowEdge)
    plain(INNER[0], LOW1, Y.low, Y.sideEdge)
    windows(south, { s0: 0, s1: q(6.88), y0: Y.plaster, y1: Y.lowEdge }, SOUTH_WINDOWS.slice(2).map((o) => ({ ...o, s: q(o.q) })))
    windows(south, { s0: q(6.88), s1: q(SOUTH), y0: Y.plaster, y1: Y.sideEdge }, SOUTH_WINDOWS.slice(0, 2).map((o) => ({ ...o, s: q(o.q) })))
    face(ctx.plaster, south, q(SOUTH), south.length, Y.plaster, Y.top, RED)
    freeWall([l, r, b, t])
  }

  /** The two free walls around the south terrace have a back, and the hole has sides. */
  function freeWall([l, r, b, t]) {
    const thick = 0.3
    const [n, m] = [[-pikk.n[0], 0, -pikk.n[1]], [-south.n[0], 0, -south.n[1]]]
    const back = (wall, normal, s0, s1, y0, y1) => ctx.plaster.poly([wall.at(s0, y0, 0.01 - thick), wall.at(s1, y0, 0.01 - thick), wall.at(s1, y1, 0.01 - thick), wall.at(s0, y1, 0.01 - thick)], normal, RED)
    for (const box of [[0, l, Y.terrace, Y.top], [r, 3.1, Y.terrace, Y.top], [l, r, Y.terrace, b], [l, r, t, Y.top]]) back(pikk, n, ...box)
    back(south, m, q(SOUTH), south.length, Y.terrace, Y.top)
    ctx.plaster.poly([south.at(q(SOUTH), Y.terrace, 0), south.at(q(SOUTH), Y.terrace, -thick), south.at(q(SOUTH), Y.top, -thick), south.at(q(SOUTH), Y.top, 0)], [-south.r[0], 0, -south.r[1]], RED)
    for (const [s, side] of [[l, 1], [r, -1]]) ctx.plaster.poly([pikk.at(s, b, 0), pikk.at(s, t, 0), pikk.at(s, t, -thick), pikk.at(s, b, -thick)], [pikk.r[0] * side, 0, pikk.r[1] * side], RED)
    ctx.plaster.poly([pikk.at(l, t, 0), pikk.at(r, t, 0), pikk.at(r, t, -thick), pikk.at(l, t, -thick)], [0, -1, 0], RED)
    ctx.paint.box(pikk, l, r, b - 0.02, b + 0.12, -thick, 0.05, CAP, { back: true })
    railing(ctx, pikk, { s0: l, s1: r, d: -0.2, height: () => b + 0.1, posts: 2, post: 0.02, top: 0.75, rails: [[0.75, 0.04]], bars: 0.13, colour: IRON, far })
  }

  /** Green metal on the top of a wall, with snow on it. Its inner side goes down to the `floor` behind the wall. */
  function cap(points, h, floor, { closed = false, width = 0.35 } = {}) {
    const ring = closed ? points : null
    const list = closed ? [...points, points[0]] : points
    const inwards = closed ? offset(ring, -width) : null
    const outwards = closed ? offset(ring, 0.05) : null
    for (let i = 1; i < list.length; i++) {
      const wall = frame(list[i - 1], list[i])
      const place = (set, k, d, up) => {
        if (set) return [set[k % set.length][0], y(up), set[k % set.length][1]]
        return wall.at(k === i ? wall.length : 0, up, d)
      }
      const [a, b] = [(up) => place(outwards, i - 1, 0.05, up), (up) => place(outwards, i, 0.05, up)]
      const [c, d] = [(up) => place(inwards, i - 1, -width, up), (up) => place(inwards, i, -width, up)]
      const n = [wall.n[0], 0, wall.n[1]]
      ctx.paint.poly([a(h - 0.17), b(h - 0.17), b(h), a(h)], n, CAP)
      ctx.snow.poly([a(h), b(h), d(h), c(h)], [0, 1, 0], SNOW)
      ctx.paint.poly([c(floor), d(floor), d(h), c(h)], n.map((v) => -v), CAP)
      if (!far) ctx.paint.poly([wall.at(0, h - 0.17, 0), wall.at(wall.length, h - 0.17, 0), b(h - 0.17), a(h - 0.17)], [0, -1, 0], CAP)
    }
  }

  function lid(points, h, up = 1) {
    const [builder, colour] = up > 0 ? [ctx.snow, SNOW] : [ctx.plaster, UNDERSIDE]
    builder.concave(points.map(([x, z]) => [x, y(h), z]), [0, up, 0], colour)
  }

  function roofs() {
    const top = [...shared, ...upperBend.slice(1), TERRACE_END, YARD0, YARD1, ...INNER, ...CORE]
    lid(top, Y.roof)
    cap(top, Y.top, Y.roof, { closed: true })
    const side = between(P0, LOW0, SOUTH)
    cap([side, P0, SCREEN], Y.top, Y.top - 0.2, { width: 0.3 })
    lid([P0, SCREEN, CORE[1], CORE[0], INNER[1], INNER[0], LOW1], Y.terrace)
    cap([INNER[0], LOW1, side], Y.sideEdge, Y.terrace, { width: 0.3 })
    lid([INNER[0], YARD1, LOW0, LOW1], Y.low)
    cap([YARD1, LOW0, LOW1], Y.lowEdge, Y.low, { width: 0.3 })
  }

  function terrace() {
    const edge = [shared.at(-1), corner, R0, R1, TERRACE_END]
    lid([...edge, ...upperBend.toReversed()], Y.terrace)
    cap(edge, Y.ledge, Y.terrace, { width: 0.25 })
    // The railing stands on a line inside the edge, so that its parts meet at the corners.
    const [, ...line] = offset([...edge, ...upperBend.toReversed()], -0.2).slice(0, edge.length)
    const first = frame(edge[0], edge[1]).at(0.3, 0, -0.2)
    line.unshift([first[0], first[2]])
    for (let i = 1; i < line.length; i++) {
      const wall = frame(line[i - 1], line[i])
      railing(ctx, wall, { s0: 0, s1: wall.length, d: 0, height: () => Y.ledge, posts: 1.9, post: 0.018, top: 0.85, rails: [[0.68, 0.02], [0.85, 0.03]], bars: 0.14, colour: IRON, far })
    }
    const light = random() < 0.6 ? random.range(0.5, 0.9) : 0.015
    pane(ctx, upper, 1, 2.9, Y.terrace + 0.1, 11.6, random(), light, 0.02)
    if (!far) for (const [s0, s1, y0, y1] of [[0.95, 1.05, 9.5, 11.6], [1.42, 1.52, 9.5, 11.6], [2.4, 2.5, 9.5, 11.6], [2.85, 2.95, 9.5, 11.6], [0.95, 2.95, 11.52, 11.62]]) ctx.paint.box(upper, s0, s1, y0, y1, 0, 0.06, FRAME)
  }

  function groundFloor() {
    ctx.plaster.surface = brick
    const south1 = between(P0, LOW0, SOUTH)
    const ring = [P0, R0, R1, YARD0, YARD1, south1]
    ctx.colliders.push({ ring })
    const long = frame(P0, R0)
    const shop = { s0: 12.55, s1: 16.05, y0: 0.35, y1: 2.68 }
    const door = { s: 10.4, w: 1.7, y: 0.15, h: 2.53, depth: 1, blind: true }
    const window = { s: (shop.s0 + shop.s1) / 2, w: shop.s1 - shop.s0, y: shop.y0, h: shop.y1 - shop.y0, light: 1.1, posts: [0.3, 0.68] }
    brickWall(long, [door, window])
    // The door stands at the back of a deep recess, at its left side for a person in the street.
    pane(ctx, long, 10.1, 11.1, 0.3, 2.4, plainSeed(random, false), 0.5, far ? 0.03 : -0.97)
    if (!far) for (const [s0, s1, y0, y1] of [[10, 10.12, 0.2, 2.5], [11.08, 11.2, 0.2, 2.5], [10, 11.2, 2.4, 2.5]]) bar(ctx.paint, long, s0, s1, y0, y1, -1, -0.9, DOOR)

    const side = { s: 5.3, w: 3.7, y: 0.25, h: 2.37, light: 1.1, posts: [0.3, 0.68] }
    brickWall(raatuse, [side])
    for (const [a, b] of [[R1, YARD0], [YARD0, YARD1], [YARD1, south1]]) brickWall(frame(a, b), [])
    const end = frame(south1, P0)
    brickWall(end, [])

    lid([P0, ...shared, corner, R0], Y.plaster, -1)
    lid([south1, YARD1, LOW0], Y.plaster, -1)

    const plates = [...Array.from({ length: 10 }, (_, i) => [long, 0.62 + 0.885 * i]), [long, 11.85], [long, 16.77], [long, 17.5], [long, 18.2],
      ...[0.88, 1.69, 2.48].map((m) => [end, end.length - m]), ...[0.87, 1.7, 2.55, 7.95, 8.75, 9.5].map((s) => [raatuse, s])]
    for (const [wall, s] of plates) face(ctx.paint, wall, s - 0.15, s + 0.15, 2.37, 2.71, PLATE, 0.02)

    ctx.plaster.surface = red
    const [x, , z] = south.at(q(6.45), 0, -0.3)
    columnAt(ctx.plaster, [x, y(Y.foot), z], y(Y.plaster), 0.16, PLATE, far ? 5 : 12)
    ctx.colliders.push({ x, z, r: 0.16 })
    for (const [wall, s] of [[long, window.s], [raatuse, side.s]]) {
      const [a, , c] = wall.at(s, 0, 1.4)
      ctx.field.add(a, y(1.6), c, '#ffdcae', 9, 6)
    }
  }

  /** Things on the pavement: the lamp in front of the corner, and two containers beside the car port. */
  function street() {
    addLamp(ctx, { x: 685.2, z: -297.1, kind: 'mast', facing: [-0.98, -0.21] }, site.ground, !far)
    for (const m of [1.3, 2.6]) {
      const s = q(m)
      const [x, , z] = south.at(s, 0, 0.75)
      const h = site.ground(x, z) - base
      ctx.paint.box(south, s - 0.58, s + 0.58, h + 0.12, h + 1.2, 0.25, 1.2, BIN, { back: true })
      ctx.snow.box(south, s - 0.62, s + 0.62, h + 1.2, h + 1.27, 0.2, 1.25, SNOW, { back: true })
    }
    const [from, to] = [q(1.3), q(2.6)].map((s) => south.at(s, 0, 0.72))
    ctx.colliders.push({ from: [from[0], from[2]], to: [to[0], to[2]], r: 0.6 })
  }

  function sign() {
    const [s0, s1, y0, y1] = [13.78, 15.67, 3.72, 4.64]
    ctx.paint.box(pikk, s0, s1, y0, y1, 0, 0.12, SIGN)
    lettering(ctx.paint, pikk, 'HENDERSONS', { s: 14.72, y: 4.16, height: 0.2, width: 1.5, weight: 0.14, d: 0.12, depth: 0.03, colour: WHITE, sides: false })
  }
}
