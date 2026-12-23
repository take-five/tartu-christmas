import { SNOW } from '../../city/building.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { rng } from '../../random.js'
import { face, flat, footing, rectangle } from '../parts/building.js'
import { lettering } from '../parts/lettering.js'
import { clad, DARK, SHINGLES, wallBetween, wallLamp, windowAt } from './walls.js'

const UNIT = rgb('#a9adb0')
const LETTERS = rgb('#c9ccd0')
/** Heights above the survey base. Floors are from the photos: a high ground floor and two rows of high windows. */
const Y = { second: 5.8, third: 9.9, gap: 14.4, roof: 15.3, top: 16 }
const WINDOWS = [[0.15, 4.7], [6.3, 3.4], [10.4, 3.4]]
/** The gap in the roof, as metres behind the wall on Riia street. */
const GAP = [4.6, 6.2]
const EDGE = 0.3

/** Riia 20: dark shingles, high windows, and a gap for machines between two flat roofs. */
export function longHouse(ctx, site) {
  const { ring, far } = site
  const random = rng(site.id)
  const base = site.house?.base ?? site.ground(...ring[0])
  const foot = footing(site).low - 0.4 - base
  const [street, east, yard, west] = ring.map((p, i) => wallBetween(p, ring[(i + 1) % 4], base))
  ctx.colliders.push({ ring })
  for (const [wall, bays, width] of [[street, 9, 1.25], [yard, 9, 1.7], [east, 0], [west, 0]]) {
    const step = wall.length / Math.max(1, bays)
    const levels = [foot, Y.second, Y.third, Y.top]
    for (let k = 0; k < 3; k++) {
      const [y, h] = WINDOWS[k]
      const list = Array.from({ length: bays }, (_, i) => windowAt(random, (i + 0.5) * step, y, width, h, k ? 0.4 : 0.8))
      clad(ctx, wall, { s0: 0, s1: wall.length, y0: levels[k], y1: levels[k + 1] }, list, SHINGLES, far)
    }
  }
  for (const wall of [street, yard]) for (const k of [1, 4, 7]) wallLamp(ctx, wall, (k * wall.length) / 9)
  const depth = east.length
  roof(0, GAP[0])
  roof(GAP[1], depth)
  flat(ctx.snow, rectangle(street, EDGE, street.length - EDGE, ...GAP), base + Y.gap, SNOW)
  const units = far ? 1 : 14
  const step = (street.length - 5) / units
  for (let i = 0; i < units; i++) ctx.metal.box(street, 2.5 + i * step, 2.5 + (i + 0.7) * step, Y.gap, Y.gap + 0.9, -GAP[1] + 0.4, -GAP[0] - 0.4, UNIT, { back: true })
  stairs()
  lettering(ctx.paint, west, 'RIIA 20', { s: west.length - 2.4, y: 6.1, height: 0.42, width: 2.2, d: 0.04, depth: 0.04, colour: LETTERS, sides: false })

  /** Roof between two depths behind the street wall, with an edge around it. The two gables have an edge in the gap as well. */
  function roof(p0, p1) {
    const L = street.length
    flat(ctx.snow, rectangle(street, EDGE, L - EDGE, p0 + EDGE, p1 - EDGE), base + Y.roof, SNOW)
    for (const [s0, s1, a, b] of [[0, L, p0, p0 + EDGE], [0, L, p1 - EDGE, p1], [0, EDGE, p0 + EDGE, p1 - EDGE], [L - EDGE, L, p0 + EDGE, p1 - EDGE]]) {
      flat(ctx.snow, rectangle(street, s0, s1, a, b), base + Y.top, SNOW)
    }
    ctx.plaster.surface = SHINGLES.surface
    const quad = (points, n) => ctx.plaster.poly(points.map(([s, y, p]) => street.at(s, y, -p)), n, SHINGLES.colour)
    const [n, r] = [[street.n[0], 0, street.n[1]], [street.r[0], 0, street.r[1]]]
    const minus = (v) => v.map((k) => -k)
    const [s0, s1, a, b] = [EDGE, L - EDGE, p0 + EDGE, p1 - EDGE]
    quad([[s0, Y.roof, a], [s1, Y.roof, a], [s1, Y.top, a], [s0, Y.top, a]], minus(n))
    quad([[s0, Y.roof, b], [s1, Y.roof, b], [s1, Y.top, b], [s0, Y.top, b]], n)
    quad([[s0, Y.roof, a], [s0, Y.roof, b], [s0, Y.top, b], [s0, Y.top, a]], r)
    quad([[s1, Y.roof, a], [s1, Y.roof, b], [s1, Y.top, b], [s1, Y.top, a]], minus(r))
    // The wall of this part towards the gap, and the inner side and the top of the gables beside the gap.
    const [d, way] = p0 ? [p0, n] : [p1, minus(n)]
    quad([[0, Y.gap, d], [L, Y.gap, d], [L, Y.top, d], [0, Y.top, d]], way)
    if (p0) return
    for (const [s, t, side] of [[0, EDGE, r], [L, L - EDGE, minus(r)]]) {
      quad([[t, Y.gap, GAP[0]], [t, Y.gap, GAP[1]], [t, Y.top, GAP[1]], [t, Y.top, GAP[0]]], side)
      flat(ctx.snow, rectangle(street, Math.min(s, t), Math.max(s, t), ...GAP), base + Y.top, SNOW)
    }
  }

  /** Outside stairs on the gable towards Riia 22, behind a dark metal net. */
  function stairs() {
    const [s0, s1] = [3, west.length - 3.4]
    face(ctx.metal, west, s0, s1, 7.6, 15.2, DARK, 0.03)
    if (far) return
    const run = (from, to, y0, y1) => ctx.metal.poly([west.at(from, y0, 0.1), west.at(to, y1, 0.1), west.at(to, y1 + 0.35, 0.1), west.at(from, y0 + 0.35, 0.1)], [west.n[0], 0, west.n[1]], UNIT.map((c) => c * 0.35))
    run(s1 - 0.3, s0 + 0.3, 7.8, 11.4)
    run(s0 + 0.3, s1 - 0.3, 11.4, 14.8)
    for (let i = 0; i <= 4; i++) {
      const s = s0 + ((s1 - s0) * i) / 4
      ctx.metal.box(west, s - 0.05, s + 0.05, 7.6, 15.2, 0, 0.14, DARK)
    }
  }
}
