import { ROOF, SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { SNOW } from '../city/building.js'
import { measuredRoof, wallTop } from '../geo/measuredRoof.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { facade, slope, stain } from './classic.js'
import { shifted } from './gothic.js'
import { wallsOf } from './masonry.js'
import { face } from './parts/building.js'
import { fieldStones } from './parts/fieldStones.js'
import { disc } from './parts/shapes.js'

// The farm buildings of Raadi manor: two long white wings and a brick house, under one blue roof.
// The outline and the roof are from the 3D building model. Doors and windows are placed from an aerial photo.
export const ids = [712857]

const LIME = rgb('#f4f1e8')
const BRICK = rgb('#c96f45')
const STONES = rgb('#a19382')
const BLUE = rgb('#1f6fb4')
const FRAME = rgb('#46503c')
const DOOR = stain('#5d7da0')
const BRIGHT = rgb('#2766a3')
const DARK = rgb('#22262a')
const GREY = rgb('#8f9599')

/** Walls by the first corner of the house outline. */
const LAWN = 5
const GABLE = 23
const LINK = [14, 22]
const HOUSE = [15, 21]

const window = (s, w = 1.05, h = 1.45, y = 1.5) => ({ s, w, h, y, bars: [1, 1] })
const arched = (s) => ({ s, w: 1, h: 1.15, y: 1.25, rise: 0.5, arc: 6, bars: [1, 1] })
const door = (s, w = 1.5, h = 2.5) => ({ s, w, h, y: 0.05, door: DOOR })

/** The lawn side of the long wing, from its far end. The wall in the outline runs the other way. */
const LONG = [door(3, 1.6), window(7.5, 0.6, 0.6, 2.6), window(12, 0.6, 0.6, 2.6), door(21, 2.6, 2.7), arched(28), arched(31), arched(34), arched(37), window(42), window(46.2), window(50.4),
  door(54.5), window(59), window(62.6), window(66.2), window(69.8), window(73.4), door(78), window(82), window(86), window(90)]

/** Fire walls stand above the roof. Each one goes from the eaves over the ridge: [distance along the ridge]. */
const RIDGES = [
  { from: [1148.1, -2188.1], to: [1232, -2121.3], half: 8.2, at: [36, 53.5, 76.5, 99] },
  { from: [1230, -2118], to: [1195.8, -2074.8], half: 8.2, at: [17] },
  { from: [1161.9, -2056.8], to: [1179.4, -2044.7], half: 5.6, at: [0.6, 13] },
]

export function build(ctx, site) {
  if (!site.house) return
  const { far, ground, house: { ring, base, roof: measured } } = site
  const near = !far
  const random = rng(site.id)
  const stones = rng(site.id + 1)
  const roof = measuredRoof(measured())
  const walls = wallsOf(ring, base)
  const inHouse = (i) => i >= HOUSE[0] && i <= HOUSE[1]
  const soil = (wall, s) => {
    const [x, , z] = wall.at(s, 0, 0.3)
    return ground(x, z) - base
  }
  ctx.colliders.push({ ring: ring.slice(LINK[1] + 1).concat(ring.slice(0, LINK[0] + 1)) }, { ring: ring.slice(HOUSE[0], LINK[1] + 1) })

  walls.forEach((wall, i) => {
    if (wall.length < 0.05) return
    const colour = inHouse(i) ? BRICK : LIME
    const tops = wallTop(roof, wall)
    const link = LINK.includes(i)
    const top = (s) => {
      const t = tops.find((p) => s <= p.s1) ?? tops.at(-1)
      return t ? t.y0 + ((t.y1 - t.y0) * (s - t.s0)) / (t.s1 - t.s0) : 6
    }
    const soils = Array.from({ length: 5 }, (_, k) => soil(wall, (wall.length * k) / 4))
    const low = Math.min(...soils) - 0.5
    const eave = tops.reduce((m, t) => Math.min(m, t.y0, t.y1), 99)
    ctx.plaster.surface = surfaceValue(inHouse(i) ? SURFACE.brick : SURFACE.roughcast, 0.4)
    const openings = link ? [] : list(i, wall, soils, eave)
    const breaks = tops.flatMap((t) => [t.s0, t.s1])
    if (link) face(ctx.plaster, wall, 0, wall.length, soil(wall, wall.length / 2) + 3.6, eave, LIME)
    else facade(ctx, wall, [0, wall.length], [low, top], openings, { colour, frame: FRAME, near, random, lit: 0.3, breaks })
    if (link) return
    if (inHouse(i)) {
      ctx.plaster.surface = surfaceValue(SURFACE.roughcast, 0.3)
      ctx.plaster.box(wall, 0, wall.length, low, Math.max(...soils) + 0.9, 0, 0.07, STONES)
      if (near) fieldStones(ctx.plaster, shifted(wall, 0.07), [0, wall.length], [Math.min(...soils), Math.max(...soils) + 0.9], stones)
    } else if (near && eave < 90 && i !== GABLE) {
      ctx.plaster.box(wall, 0, wall.length, eave - 0.3, eave - 0.12, 0, 0.12, LIME)
      for (let s = 9; s < wall.length - 2; s += 12) if (openings.every((o) => Math.abs(o.s - s) > o.w / 2 + 0.3)) ctx.metal.box(wall, s - 0.05, s + 0.05, soil(wall, s), eave, 0, 0.1, GREY)
    }
    if (i === GABLE) gable(wall, top)
    for (const o of openings) if (o.door) {
      ctx.field.add(...wall.at(o.s, o.y + o.h + 0.9, 0.8), '#ffd79c', 11, 8)
      ctx.glow.box(wall, o.s - 0.12, o.s + 0.12, o.y + o.h + 0.45, o.y + o.h + 0.65, 0.05, 0.2, [3, 2.4, 1.5])
      if (near) ctx.plaster.box(wall, o.s - o.w / 2 - 0.4, o.s + o.w / 2 + 0.4, o.y - 0.5, o.y, 0, 0.9, STONES, { topColour: SNOW })
    }
  })

  ctx.plaster.surface = surfaceValue(SURFACE.roughcast, 0.4)
  for (const { points, normal } of roof.steps) ctx.plaster.concave(points.map(raise), normal, LIME)
  ctx.roof.surface = surfaceValue(ROOF.slick, 0.5)
  for (const { points, normal } of roof.faces) ctx.roof.concave(points.map(raise), normal, BLUE)
  RIDGES.forEach(fireWalls)
  passage()
  ctx.plaster.surface = 0

  function raise([x, y, z]) {
    return [x, base + y, z]
  }

  /** Openings of one wall. `y` counts from the ground in front of it. */
  function list(i, wall, soils, eave) {
    const L = wall.length
    const put = (o) => ({ ...o, y: o.y + soil(wall, o.s) })
    const fits = (o) => o.s - o.w / 2 > 0.4 && o.s + o.w / 2 < L - 0.4 && o.y + o.h + (o.rise ?? 0) < eave - 0.35
    if (i === LAWN) return LONG.map((o) => put({ ...o, s: L - o.s })).filter(fits)
    if (i === GABLE || L < 4) return []
    const step = inHouse(i) ? 4.4 : 3.9
    const n = Math.floor(L / step)
    return Array.from({ length: n }, (_, k) => {
      const s = ((k + 0.5) * L) / n
      if (n > 3 && k % 6 === 3) return put(door(s))
      return put(inHouse(i) ? window(s, 0.9, 0.9, 1.9) : window(s))
    }).filter(fits)
  }

  /** The end wall towards the brick house has a round window, and a blue door with outside stairs. */
  function gable(wall, top) {
    const m = wall.length / 2
    const floor = soil(wall, m)
    disc(ctx.metal, wall, { s: m, y: Math.min(top(m) - 1.1, floor + 7), r: 0.42, d: 0.03, colour: DARK, parts: far ? 8 : 18 })
    face(ctx.paint, wall, m + 1.2, m + 2.2, floor + 2.2, floor + 4.3, BRIGHT, 0.04)
    face(ctx.paint, wall, m - 3.6, m - 2.5, floor, floor + 2.1, BRIGHT, 0.04)
    ctx.metal.box(wall, m + 0.9, m + 2.5, floor + 2.08, floor + 2.18, 0, 1.1, GREY, { topColour: SNOW })
    const run = [wall.at(m + 0.9, floor + 2.15, 0.1), wall.at(m - 1.9, floor, 0.1), wall.at(m - 1.9, floor, 1), wall.at(m + 0.9, floor + 2.15, 1)]
    slope(ctx.metal, run, GREY)
    slope(ctx.metal, run.map(([x, y, z]) => [x, y - 0.12, z]), GREY, -1)
    for (const h of [0.55, 1]) for (const f of [1, -1]) for (const [[a, p], [b, q]] of [[[-1.9, h], [0.9, 2.15 + h]], [[0.9, 2.15 + h], [2.5, 2.15 + h]]]) {
      ctx.metal.poly([[a, p], [b, q], [b, q + 0.05], [a, p + 0.05]].map(([s, y]) => wall.at(m + s, floor + y, 1.05)), [wall.n[0] * f, 0, wall.n[1] * f], GREY)
    }
    const [a, b] = [wall.at(m - 1.9, 0, 0.6), wall.at(m + 2.5, 0, 0.6)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.5 })
    ctx.field.add(...wall.at(m, floor + 4.4, 1.4), '#ffd79c', 12, 9)
  }

  function fireWalls({ from, to, half, at }) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const r = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    for (const t of at) {
      // Heights of the roof on both sides of the strip, from one eave to the other.
      const steps = far ? 4 : 12
      const line = Array.from({ length: steps + 1 }, (_, k) => {
        const e = -half + (2 * half * k) / steps
        const [x, z] = [from[0] + r[0] * t - r[1] * e, from[1] + r[1] * t + r[0] * e]
        const y = Math.max(...[-0.3, 0, 0.3].map((q) => roof.height(x + r[0] * q, z + r[1] * q) ?? -99))
        return y > 0 ? [x, base + y + 0.38, z] : null
      })
      for (let k = 1; k < line.length; k++) {
        const [a, b] = [line[k - 1], line[k]]
        if (!a || !b) continue
        const shift = ([x, y, z], q, drop = 0) => [x + r[0] * q, y - drop, z + r[1] * q]
        slope(ctx.roof, [shift(a, -0.22), shift(a, 0.22), shift(b, 0.22), shift(b, -0.22)], BLUE)
        for (const f of [1, -1]) ctx.roof.poly([shift(a, 0.22 * f), shift(b, 0.22 * f), shift(b, 0.22 * f, 0.9), shift(a, 0.22 * f, 0.9)], [r[0] * f, 0, r[1] * f], BLUE)
      }
    }
  }

  /** The drive goes below the link between the white wing and the brick house. */
  function passage() {
    const [p, q] = LINK.map((i) => walls[i])
    const y = soil(p, p.length / 2) + 3.6
    ctx.plaster.poly([p.at(0, y), p.at(p.length, y), q.at(0, y), q.at(q.length, y)], [0, -1, 0], LIME)
    // Side walls of the passage.
    for (const [a, b] of [[p.at(0, 0), q.at(q.length, 0)], [q.at(0, 0), p.at(p.length, 0)]]) {
      const L = Math.hypot(b[0] - a[0], b[2] - a[2])
      const mid = walls[LINK[0]].at(p.length / 2, 0, -2)
      let n = [(b[2] - a[2]) / L, -(b[0] - a[0]) / L]
      if ((mid[0] - a[0]) * n[0] + (mid[2] - a[2]) * n[1] < 0) n = n.map((v) => -v)
      ctx.plaster.poly([[a[0], base - 0.5, a[2]], [b[0], base - 0.5, b[2]], [b[0], base + y, b[2]], [a[0], base + y, a[2]]], [n[0], 0, n[1]], LIME)
    }
    const [x, , z] = p.at(p.length / 2, 0, -2)
    ctx.field.add(x, base + y - 0.5, z, '#ffd79c', 20, 10)
  }
}
