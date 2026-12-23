import { SNOW } from '../city/building.js'
import { windowHood } from '../city/facade.js'
import { dentils, downpipe } from '../city/facade/details.js'
import { surround } from '../city/facade/windows.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { face, plainSeed } from './parts/building.js'
import { SERIF } from './parts/glyphs.js'
import { lettering } from './parts/lettering.js'
import { facing, windowWall } from './parts/windowWall.js'

// Hotel Lydia, Ülikooli 14: a pink house from the 19th century, and a new part of pale concrete with a cut corner from 2016.
// Sources: the photos and elevations of the architects on allianss.eu/projects/hotel-lydia-tartu, only for looking, and
// aerial photos of Maa- ja Ruumiamet of 2022 to 2024. The outline and the height of the flat roof are from the map.
// Guesses: the walls to the yard, the door of the pink house, which flags hang there, and the doors in the glass front.
export const ids = [30224636]

const CONCRETE = rgb('#d9dade')
const JOINT = rgb('#a4a6ad')
const FRAME = rgb('#1d1a19')
const PINK = rgb('#dcb9c0')
const GREEN = rgb('#aab4a6')
const TRIM = rgb('#ebe8e4')
const IRON = rgb('#2a2725')
const BRICK = rgb('#8e4236')
const PIPE = rgb('#b9bcc2')
const DOOR = rgb('#6b4a35')

/** The pavement on Ülikooli. Heights below count from here. */
const BASE = 1.75
const LOW = -0.6
const ROOF = 16.65
/** The walls of the new part end at this height at its corner. From there the edge rises to both sides. */
const CORNER_EAVE = 10.2
/** The flat roof starts this far behind both walls of the corner. */
const SETBACK = 4
/** [foot, top] of the windows in each row, from the elevations. */
const ROWS = { ground: [0.05, 3], tall: [3.75, 6.8], third: [7.65, 9.9], fourth: [10.6, 12.6], fifth: [13.8, 15.7] }
const PINK_EAVE = 12.75
/** The new roof storey of the pink house leans back by this much. */
const PINK_SLOPE = 3.3
const COLUMNS = [2.3, 7.1, 10.2, 13.3, 16.4, 19.5, 22.7, 25.8]
const FLAGS = [['#5d2a68'], ['#1f3f94'], ['#2f6fc4', '#15171a', '#e8eaec'], ['#4d7038']]

const row = (from, step, count) => Array.from({ length: count }, (_, k) => from + step * k)
const place = (x, w, [y0, y1], more) => ({ x, w, y: y0, h: y1 - y0, panes: 'side', ...more })

export function build(ctx, site) {
  const { far, ring } = site
  const random = rng(site.id)
  const concrete = surfaceValue(SURFACE.plaster, 0.15)
  const plaster = surfaceValue(SURFACE.plaster, 0.4)
  const look = { far, random, frame: FRAME, lit: 0.55 }
  /** The wall from a point of the outline to the next one. A viewer has the next point on the left. */
  const wallAt = (i) => facing(ring[(i + 1) % ring.length], ring[i], BASE)
  const [street, park, back, pink, step] = [11, 10, 9, 13, 12].map(wallAt)

  // A slope is a plane that leaves the wall at `eave(x)`, and `x` counts from the left end of the wall.
  const slopes = {
    street: slope(street, street.length, 0, ROOF - 2.75),
    park: slope(park, 0, park.length, ROOF),
    pink: { wall: pink, eave: () => PINK_EAVE, depth: (x, y) => Math.max(0, ((y - PINK_EAVE) / (ROOF - PINK_EAVE)) * PINK_SLOPE), rise: (ROOF - PINK_EAVE) / PINK_SLOPE },
  }

  ctx.plaster.surface = concrete
  newPart()
  signs()
  ctx.plaster.surface = plaster
  oldPart()
  flags()
  yard()
  roof()
  planter()
  ctx.colliders.push({ ring })

  /** The edge rises from the corner of the house at `corner` to `high` at the other end `end`. */
  function slope(wall, corner, end, high) {
    const eave = (x) => CORNER_EAVE + ((high - CORNER_EAVE) * (x - corner)) / (end - corner)
    const rise = (ROOF - eave(corner + Math.sign(end - corner) * SETBACK)) / SETBACK
    return { wall, eave, rise, depth: (x, y) => Math.max(0, (y - eave(x)) / rise) }
  }

  /** A point on the wall or on the slope above it, `out` metres in front of its face. */
  function on({ wall, depth, rise }, x, y, out = 0) {
    const d = depth(x, y)
    const length = Math.hypot(1, rise)
    const [forward, up] = d > 0 ? [(out * rise) / length, out / length] : [out, 0]
    return wall.at(wall.length - x, y + up, forward - d)
  }
  function normalOf({ wall, rise }, leaning) {
    const length = Math.hypot(1, rise)
    return leaning ? [(wall.n[0] * rise) / length, 1 / length, (wall.n[1] * rise) / length] : [wall.n[0], 0, wall.n[1]]
  }

  /** A window that can fold over the edge between the wall and the slope. */
  function folded(plane, x, w, [y0, y1], lit = random() < look.lit) {
    const [seed, level] = [plainSeed(random, false), lit ? random.range(0.45, 0.95) : 0.015]
    const [l, r] = [x - w / 2, x + w / 2]
    const edge = (at) => Math.min(y1, Math.max(y0, plane.eave(at)))
    const patch = (builder, colour, [a, b], [p, q], [s, t], out, leaning, more = []) => {
      const corners = [[a, p], [b, q], [b, t], [a, s]]
      if (Math.max(s - p, t - q) < 0.05) return
      builder.poly(corners.map(([u, v]) => on(plane, u, v, out)), normalOf(plane, leaning), colour, ...more.map((m) => (typeof m === 'function' ? corners.map(m) : m)))
    }
    const both = (builder, colour, x0, x1, low, high, out, more) => {
      const [ea, eb] = [edge(x0), edge(x1)].map((e) => Math.min(high, Math.max(low, e)))
      patch(builder, colour, [x0, x1], [low, low], [ea, eb], out, false, more)
      patch(builder, colour, [x0, x1], [ea, eb], [high, high], out, true, more)
    }
    both(ctx.paint, FRAME, l - 0.08, r + 0.08, y0 - 0.08, y1 + 0.08, 0.02)
    both(ctx.window, [1, 1, 1], l, r, y0, y1, 0.05, [([u, v]) => [(u - l) / w, (v - y0) / (y1 - y0)], [w, y1 - y0, seed, level]])
    if (!far) both(ctx.paint, FRAME, l + w * 0.64 - 0.03, l + w * 0.64 + 0.03, y0, y1, 0.08)
  }

  function newPart() {
    const front = [
      ...row(3.2, 1.72, 6).map((x, k) => place(x, 1.3, ROWS.ground, { light: k > 3 ? 1.1 : 0.8, panes: k === 4 || k === 1 ? 'door' : 'side' })),
      ...row(1.5, 1.72, 7).map((x) => place(x, 1.15, ROWS.tall, { light: 0.95 })),
      ...[1, 2.8, 5.2, 7.4, 9.6, 11.8].map((x) => place(x, 1, ROWS.third)),
    ]
    const side = [
      ...row(1.3, 1.9, 8).map((x) => place(x, 1.2, ROWS.ground, { light: 0.7 })),
      ...row(1.3, 1.9, 10).map((x) => place(x, 1.2, ROWS.tall, { light: 0.95 })),
      ...row(20.7, 2, 7).map((x) => place(x, 1.7, [3.7, ROWS.tall[1]], { light: 1 })),
      ...row(1.4, 2.12, 16).map((x) => place(x, 1.05, ROWS.third)),
    ]
    windowWall(ctx, street, [0, street.length, LOW, CORNER_EAVE], front, CONCRETE, look)
    windowWall(ctx, park, [0, park.length, LOW, CORNER_EAVE], side, CONCRETE, look)
    windowWall(ctx, back, [0, back.length, LOW, CORNER_EAVE], row(1.6, 2.24, 12).map((x) => place(x, 1.05, ROWS.third)), CONCRETE, look)
    for (const plane of [slopes.street, slopes.park]) upper(plane)
    upper({ wall: back, eave: () => ROOF, depth: () => 0, rise: 1 })
    const corner = street.at(0, CORNER_EAVE)
    const top = topCorner()
    const triangle = (plane, points) => ctx.plaster.poly(points, normalOf(plane, true), CONCRETE)
    const { length } = street
    triangle(slopes.street, [corner, street.at(length, slopes.street.eave(0)), on(slopes.street, 0, ROOF), top])
    triangle(slopes.park, [corner, park.at(0, ROOF), top])
    for (const x of [1, 3, 5, 7.2, 9.7]) folded(slopes.street, x, 1, ROWS.fourth)
    for (const x of [1.8, 4.1, 6.2, 8.4]) folded(slopes.street, x, 1, ROWS.fifth)
    for (const x of row(3.4, 2.12, 15)) folded(slopes.park, x, 1.05, ROWS.fourth)
    for (const x of row(5.4, 2.12, 14)) folded(slopes.park, x, 1.05, ROWS.fifth)
    const flatBack = { wall: back, eave: () => ROOF, depth: () => 0, rise: 1 }
    for (const rows of [ROWS.fourth, ROWS.fifth]) for (const x of row(1.6, 2.24, 12)) folded(flatBack, x, 1.05, rows)
    if (!far) joints()
    for (const [wall, x, power] of [[street, 4.9, 8], [street, 10.9, 12], [park, 22, 9], [park, 30, 9]]) {
      const [px, , pz] = wall.at(wall.length - x, 0, 1.6)
      ctx.field.add(px, site.ground(px, pz) + 1.8, pz, '#ffcb8f', power, 8)
    }
  }

  /** The wall between the last straight row and the sloping edge. */
  function upper({ wall, eave }) {
    const { length } = wall
    ctx.plaster.poly([wall.at(length, CORNER_EAVE), wall.at(0, CORNER_EAVE), wall.at(0, eave(length)), wall.at(length, eave(0))], [wall.n[0], 0, wall.n[1]], CONCRETE)
  }

  /** The place where both slopes reach the flat roof. */
  function topCorner() {
    // Both walls go away from the corner at an angle, and the point is `SETBACK` metres behind each of them.
    const [a, b] = [street, park]
    const at = street.at(0, ROOF)
    const det = a.n[0] * b.n[1] - a.n[1] * b.n[0]
    return [at[0] + (-SETBACK * (b.n[1] - a.n[1])) / det, ROOF + BASE, at[2] + (-SETBACK * (a.n[0] - b.n[0])) / det]
  }

  /** Thin lines between the concrete panels. */
  function joints() {
    const line = (wall, s0, s1, y0, y1) => face(ctx.plaster, wall, s0, s1, y0, y1, JOINT, 0.008)
    for (const wall of [street, park]) {
      for (const y of [3.38, 7.22, 10.18]) line(wall, 0, wall.length, y - 0.012, y + 0.012)
      for (let x = 2.36; x < wall.length - 0.5; x += 3.44) for (const [y0, y1] of [[3.4, 3.7], [6.9, 7.6], [9.98, 10.18]]) line(wall, wall.length - x - 0.012, wall.length - x + 0.012, y0, y1)
    }
  }

  function signs() {
    const write = (wall, text, x, y, height, width, font, lean = 0) => lettering(ctx.paint, wall, text, { s: wall.length - x, y, height, width, weight: 0.15, d: 0.05, depth: 0.05, colour: IRON, font, lean, sides: !far })
    for (const [wall, x, y] of [[street, 6.4, 3.22], [park, 24, 7]]) {
      write(wall, 'RESTORAN', x - 0.45, y, 0.15, 1.1)
      write(wall, 'Hõlm', x + 0.75, y - 0.03, 0.42, 0.95, undefined, 0.3)
    }
    write(street, 'HOTELL', 9.35, 3.22, 0.16, 0.8)
    write(street, 'LYDIA', 10.7, 3.22, 0.38, 1.45, SERIF)
    // Two spread wings beside the name.
    const n = [street.n[0], 0, street.n[1]]
    const s = street.length - 11.85
    for (const side of [-1, 1]) {
      const wing = [[0, 0.02], [0.2, 0.2], [0.42, 0.34], [0.3, 0.14], [0.04, -0.1]].map(([a, b]) => street.at(s - side * a * (side > 0 ? 1 : 0.7), 3.35 + b, 0.09))
      ctx.paint.concave(wing, n, IRON)
    }
  }

  function oldPart() {
    const L = pink.length
    const gate = { x: 2.35, w: 2.7, y: -0.1, h: 2.3, arch: 0.7, solid: DOOR.map((c) => c * 1.3) }
    const window = (y, h) => (x) => ({ x, w: 1.15, y, h })
    const rows = [
      { from: LOW - 1.4, to: 4.35, colour: GREEN, list: [gate, { x: COLUMNS[1], w: 1.3, y: 0.25, h: 3, solid: DOOR.map((c) => c * 1.9) }, ...COLUMNS.slice(2).map(window(1.4, 2.4))] },
      { from: 4.35, to: 8.7, colour: PINK, list: [{ x: COLUMNS[0], w: 1.9, y: 5.4, h: 2.4, panes: 'triple' }, ...COLUMNS.slice(1).map(window(5.4, 2.4))] },
      { from: 8.7, to: 12.1, colour: PINK, list: COLUMNS.map(window(9.35, 2)) },
    ]
    for (const { from, to, colour, list } of rows) {
      windowWall(ctx, pink, [0, L, from, to], list, colour, { ...look, frame: TRIM, plain: false })
      if (!far) for (const o of list) {
        if (o.arch) continue
        const at = { ...o, s: L - o.x }
        surround(ctx, pink, at, TRIM, o.solid ? 'door' : 'flat')
        if (from === 4.35) windowHood(ctx, pink, at, TRIM, 'flat')
      }
    }
    for (const [y0, y1, d] of [[4.25, 4.5, 0.14], [8.6, 8.8, 0.1], [12.1, 12.45, 0.22], [12.45, PINK_EAVE, 0.5]]) ctx.plaster.box(pink, -d, L + d, y0, y1, 0, d, TRIM)
    ctx.snow.poly([pink.at(-0.5, PINK_EAVE + 0.02, 0.5), pink.at(L + 0.5, PINK_EAVE + 0.02, 0.5), pink.at(L + 0.5, PINK_EAVE + 0.1, -0.1), pink.at(-0.5, PINK_EAVE + 0.1, -0.1)], [0, 1, 0], SNOW)
    if (!far) {
      dentils(ctx, pink, 12.15, TRIM)
      downpipe(ctx, pink, 0.35, 0.05, PINK_EAVE - 0.4, PIPE)
    }
    // The pale roof storey that came with the new part.
    ctx.plaster.surface = concrete
    ctx.plaster.poly([pink.at(0, PINK_EAVE), pink.at(L, PINK_EAVE), pink.at(L, ROOF, -PINK_SLOPE), pink.at(0, ROOF, -PINK_SLOPE)], normalOf(slopes.pink, true), CONCRETE)
    for (const x of COLUMNS) folded(slopes.pink, x, 1.05, [13.5, 15.5])
    const side = [-pink.r[0], 0, -pink.r[1]]
    ctx.plaster.poly([pink.at(0, PINK_EAVE - 1), pink.at(0, PINK_EAVE), pink.at(0, ROOF, -PINK_SLOPE), pink.at(0, PINK_EAVE - 1, -PINK_SLOPE)], side, CONCRETE)
    const top = on(slopes.street, 0, ROOF)
    ctx.plaster.poly([street.at(street.length, PINK_EAVE - 1), street.at(street.length, slopes.street.eave(0)), top, [top[0], BASE + PINK_EAVE - 1, top[2]]], [street.r[0], 0, street.r[1]], CONCRETE)
    ctx.plaster.surface = plaster
    face(ctx.plaster, step, 0, step.length, LOW, PINK_EAVE, PINK)
  }

  function flags() {
    FLAGS.forEach((colours, k) => {
      const s = 1.9 + k * 2.1
      const [from, to] = [[4.9, 0.05], [6.2, 1.5]]
      const pole = (t, up = 0) => pink.at(s, from[0] + (to[0] - from[0]) * t + up, from[1] + (to[1] - from[1]) * t)
      for (const side of [-1, 1]) {
        const n = [pink.r[0] * side, 0, pink.r[1] * side]
        ctx.metal.poly([pole(0), pole(1), pole(1, 0.05), pole(0, 0.05)], n, IRON)
        colours.forEach((colour, i) => {
          const [t0, t1] = [i, i + 1].map((v) => 0.98 - (0.55 * v) / colours.length)
          ctx.fabric.poly([pole(t0), pole(t1), pole(t1, -1.25), pole(t0, -1.25)], n, rgb(colour))
        })
      }
    })
  }

  /** Walls that only the yard sees. */
  function yard() {
    for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
      const wall = wallAt(i)
      const colour = i === 0 ? PINK : CONCRETE
      face(ctx.plaster, wall, 0, wall.length, LOW, i === 0 ? PINK_EAVE : ROOF, colour)
      if (i === 0) ctx.plaster.poly([wall.at(0, PINK_EAVE), wall.at(wall.length, PINK_EAVE), wall.at(wall.length, ROOF), wall.at(PINK_SLOPE, ROOF)], [wall.n[0], 0, wall.n[1]], CONCRETE)
      if (i === 0 || i === 6 || wall.length < 3) continue
      const plane = { wall, eave: () => ROOF, depth: () => 0, rise: 1 }
      const count = Math.floor(wall.length / 2.6)
      for (const y of [1.1, 4.4, 7.65, 10.6, 13.8]) for (let k = 0; k < count; k++) {
        const x = ((k + 0.5) / count) * wall.length
        const [px, , pz] = wall.at(wall.length - x, 0, 0.5)
        if (site.ground(px, pz) - BASE < y - 0.4) folded(plane, x, 1.05, [y, y + 1.9])
      }
    }
  }

  function roof() {
    const flat = (p) => [p[0], BASE + ROOF, p[2]]
    const outline = [pink.at(pink.length, 0, -PINK_SLOPE), ...ring.slice(1, 11).map(([x, z]) => [x, 0, z]), topCorner(), on(slopes.street, 0, ROOF), pink.at(0, 0, -PINK_SLOPE)].map(flat)
    ctx.snow.concave(outline, [0, 1, 0], SNOW)
  }

  /** The brick wall around the plants above the steps. The map has a low grey wall in its place. */
  function planter() {
    ctx.plaster.surface = surfaceValue(SURFACE.brick, 0.4)
    const line = [[-55.8, 98.2], [-60.5, 99.5], [-68.6, 84.2], [-76.3, 77.4]]
    for (let i = 1; i < line.length; i++) {
      const wall = facing(line[i], line[i - 1], 0)
      const blocks = Math.max(1, Math.round(wall.length / 2.4))
      for (let k = 0; k < blocks; k++) {
        const [s0, s1] = [k, k + 1].map((v) => (v / blocks) * wall.length)
        const heights = [s0, s1].flatMap((s) => [-0.3, 0.3].map((d) => site.ground(...[0, 2].map((c) => wall.at(s, 0, d)[c]))))
        const top = Math.max(...heights) + 0.95
        // The low wall of the map is inside.
        ctx.plaster.box(wall, s0 - 0.02, s1 + 0.02, Math.min(...heights) - 0.4, top, -0.27, 0.27, BRICK, { back: true })
        ctx.snow.box(wall, s0 - 0.03, s1 + 0.03, top, top + 0.08, -0.29, 0.29, SNOW, { back: true, bottom: false })
      }
    }
    ctx.plaster.surface = concrete
  }
}
