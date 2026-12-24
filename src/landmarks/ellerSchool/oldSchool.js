import { SNOW, faceNormal } from '../../city/building.js'
import { addDescribedWall } from '../../city/fronts/describedWall.js'
import { ROOF, SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { face, flatRoof, pane } from '../parts/building.js'
import { EYE, FLOOR, LINK, NICHE, at, frame, ringOf, wallFrom } from './plan.js'

// The old house of the school on Lossi street. The panorama from 2016 shows the wall to the courtyard, and a photo from 2017
// and aerial photos from 2022 to 2024 show the street. Heights of the roofs come from the laser scan.
const YARD = '#cdd2a6'
const PALE = '#dfdccf'
const YELLOW = '#d8b964'
const SHEET = rgb('#8d8c7c')
const METAL = rgb('#a9b0b4')
const FELT = rgb('#4d4c4a')
const WHITE = rgb('#e6e5de')
const NEIGHBOUR = { eave: 25.4, colour: rgb('#d9a88c') }
const STREET = { base: 12, t: 31.97, corner: 19.45, s1: 40.75, eave: 8.75 }
const FLAT = 24.3
const TALL = { front: 25.5, back: 28.2, t: 25.6 }

const YARD_WALL = {
  colour: YARD, trim: '#e6e6d8', frame: '#ece9e0',
  windows: [[0.6, 1.8], [4.3, 1.8], [7.9, 1.3]].map(([y, h]) => ({ x: [3.9, 7.8, 11.8, 15.4], y, w: 1.6, h, panes: 'triple', surround: 'none' })),
  plinth: { to: -0.75, colour: '#87846c', cellar: { x: [3.9, 7.8, 11.8], y: -1.65, w: 1.5, h: 0.6 } },
  bands: [{ y: -0.75, h: 0.3, d: 0.05 }, { y: 3, h: 0.3, d: 0.12 }, { y: 6.8, h: 0.25, d: 0.12 }],
  cornice: { h: 0.9, d: 0.5 },
  pipes: [5.7, 17.1], lamps: [{ x: 2.4, y: 2.6 }],
}
/** Part with pilasters and round windows. The ground floor is a guess from the photo of 2017, which shows it from the side. */
const YELLOW_WALL = {
  colour: YELLOW, trim: '#e9e6da',
  windows: [
    { x: [1.7, 5.6], y: 10, w: 1.25, h: 1.6, arch: true, panes: 'cross', surround: 'wide' },
    { x: [1.7, 5.6], y: 6.6, w: 1.25, h: 1.9, panes: 'cross', surround: 'flat' },
    { x: [1.7], y: 3.4, w: 1.2, h: 1.8, panes: 'cross', surround: 'flat' },
  ],
  doors: [{ x: 5.6, y: 2, w: 1.5, h: 3, colour: '#3c2f28', steps: 1, surround: 'wide' }],
  bands: [{ y: 5.7, h: 0.35, d: 0.12 }, { y: 9.2, h: 0.2, d: 0.08 }],
  pilasters: { x: [0.35, 3.65, 7.1], w: 0.5, d: 0.1, from: 6.05 },
  cornice: { h: 0.8, d: 0.45 },
  attics: [{ kind: 'wall', x: 3.72, w: 7.2, h: 0.6 }],
  lamps: [{ x: 3.65, y: 4.6 }],
}
const PALE_WALL = {
  colour: PALE, trim: '#efece2',
  windows: [2.9, 6.3].map((y) => ({ x: [2, 5, 9.4, 11.7, 15.3, 18.7], y, w: 1.15, h: 1.8, panes: 'cross', surround: 'flat' })),
  plinth: { to: 1.95, colour: '#a7a498' },
  bands: [{ y: 5.3, h: 0.22, d: 0.08 }],
  pilasters: { x: [0.4, 7.1, 14, 20.9], w: 0.45, d: 0.08, from: 1.95 },
  cornice: { h: 0.55, d: 0.4 },
  gable: { x: 10.5, w: 7, rise: 3.2, curved: true, lunette: 1.3 },
  pipes: [0.15],
}
const EAST_WALL = {
  colour: PALE, trim: '#efece2',
  windows: [{ x: [8], y: 3.1, w: 1.6, h: 1.5, panes: 'triple', surround: 'none' }, { x: [8], y: 6.7, w: 1.6, h: 1.5, panes: 'triple', surround: 'none' }],
  plinth: { to: 1.2, colour: '#a7a498' },
  cornice: { h: 0.55, d: 0.4 },
}

export function oldSchool(ctx, { ground, far, random }) {
  const seed = 0.4
  const plaster = surfaceValue(SURFACE.plaster, seed)
  const look = {
    wall: rgb(PALE), trim: rgb('#e9e6da'), frame: rgb('#ece9e0'), plinth: rgb('#9c998c'), door: '#4a382c', surround: 'flat', panes: 'cross', seed,
    skin: { wall: plaster, trim: 0, gable: plaster, plinth: surfaceValue(SURFACE.roughcast, seed), back: plaster }, pipe: rgb('#c3c6bd'), roof: SHEET, roofSkin: surfaceValue(ROOF.tin, seed),
  }
  const lit = () => (random() < 0.5 ? random.range(0.4, 0.95) : 0.015)
  const describe = (left, right, base, front, eave) => {
    const wall = wallFrom(left, right, base)
    addDescribedWall(ctx, wall, front, { near: !far, usual: eave, tops: [{ s0: 0, s1: wall.length, y0: eave, y1: eave }], look, roofAt: () => eave, ground: (x, z) => ground(x, z) - base, random, lit })
  }
  const { base, t, corner, s1, eave } = STREET
  describe([36.54, LINK.t1], [LINK.s1, LINK.t1], EYE, YARD_WALL, FLAT + 0.45 - EYE)
  describe([LINK.s0, t], [corner, t], base, YELLOW_WALL, TALL.front - base)
  describe([corner, t], [s1, t], base, PALE_WALL, eave)
  describe([s1, t], [s1, 20.39], base, EAST_WALL, eave)

  /** Wall without windows. */
  const blind = (left, right, y0, y1, colour) => {
    const wall = wallFrom(left, right, 0)
    ctx.plaster.surface = plaster
    face(ctx.plaster, wall, 0, wall.length, y0, y1, colour)
    ctx.plaster.surface = 0
  }
  const low = Math.min(...[[36.6, 14.2], [38.4, 17.5], [40.8, 20.3]].map((p) => ground(...at(...p)))) - 0.5
  blind([36.54, 20.39], [36.54, LINK.t1], low, FLAT + 0.45, rgb(YARD))
  blind([s1, 20.39], [36.54, 20.39], low, base + eave, rgb(PALE))
  blind([38.27, 17.56], [36.54, 17.56], low, 15.1, rgb(PALE))
  blind([38.27, 20.39], [38.27, 17.56], low, 15.1, rgb(PALE))
  flatRoof(ctx, ringOf(36.55, 38.27, 17.56, 20.38), 15.1, FELT, { rim: 0.12, over: 0.05 })
  roofs()
  tallPart()
  neighbour()
  flag()

  /** Flat roof behind a slope to the street, which also goes around the east end. */
  function roofs() {
    flatRoof(ctx, ringOf(corner, 36.5, LINK.t1 + 0.3, 25.6), FLAT, FELT, { rim: 0.2, over: 0 })
    const [edge, high] = [base + eave + 0.08, FLAT + 0.35]
    const [o, r] = [s1 + 0.42, 36.5]
    ctx.roof.surface = surfaceValue(ROOF.tin, seed)
    for (const slope of [
      [[corner, t + 0.42, edge], [o, t + 0.42, edge], [r, 25.6, high], [corner, 25.6, high]],
      [[o, t + 0.42, edge], [o, 20.2, edge], [r, 20.2, high], [r, 25.6, high]],
    ]) {
      const points = slope.map(([s, q, y]) => frame.at(s, y, q))
      const n = faceNormal(points)
      ctx.roof.poly(points, n[1] < 0 ? n.map((v) => -v) : n, SHEET)
    }
    ctx.roof.surface = 0
    // The triangle below the end of the slope, and the back of its upper edge.
    ctx.plaster.poly([frame.at(s1, base + eave, 20.39), frame.at(r, base + eave, 20.39), frame.at(r, high - 0.05, 20.39)], [-frame.n[0], 0, -frame.n[1]], rgb(PALE))
    if (!far) for (const s of [24.5, 35.4]) roofWindow(s)
    ctx.metal.box(frame, 20, 23.2, FLAT, FLAT + 3.4, LINK.t1 + 0.5, LINK.t1 + 4, METAL, { back: true, topColour: SNOW })
  }

  function roofWindow(s) {
    const slope = (FLAT + 0.35 - base - eave) / (t + 0.42 - 25.6)
    const y = (q) => base + eave + 0.08 + (t + 0.42 - q) * slope + 0.08
    ctx.window.poly([[s - 0.4, 29.6], [s + 0.4, 29.6], [s + 0.4, 28.5], [s - 0.4, 28.5]].map(([a, q]) => frame.at(a, y(q), q)), [frame.n[0] * slope, 1, frame.n[1] * slope], [1, 1, 1], [[1, 0], [0, 0], [0, 1], [1, 1]], [0.8, 1.1, 0.3, 0.5])
  }

  /** The part behind the yellow front is one storey higher than the front itself. */
  function tallPart() {
    const [a, b] = [LINK.s0 + 0.05, corner]
    flatRoof(ctx, ringOf(a, b, TALL.t, t - 0.1), TALL.front, FELT, { rim: 0.05, over: 0 })
    blind([b, t], [b, TALL.t], base + eave, TALL.front, rgb(YELLOW))
    // The third house and the brick block hide most of these walls.
    blind([a, TALL.t], [a, t], base - 1, TALL.front, rgb(YELLOW))
    blind([a, 0.05], [a, TALL.t], base - 1, LINK.roof, rgb(YELLOW))
    blind([LINK.s1, 0.05], [a, 0.05], base - 1, LINK.roof, rgb(YELLOW))
    blind([LINK.s1 - 0.2, NICHE.t0], [LINK.s1 - 0.2, 0.05], FLOOR - 0.5, NICHE.top, rgb(YELLOW))
    for (const [left, right, y0] of [[[a, TALL.t], [b, TALL.t], TALL.front], [[b, TALL.t], [b, LINK.t1 + 0.1], FLAT], [[b, LINK.t1 + 0.1], [a, LINK.t1 + 0.1], LINK.roof], [[a, LINK.t1 + 0.1], [a, TALL.t], LINK.roof]]) {
      const wall = wallFrom(left, right, 0)
      face(ctx.metal, wall, 0, wall.length, y0, TALL.back, METAL)
    }
    flatRoof(ctx, ringOf(a, b, LINK.t1 + 0.1, TALL.t), TALL.back, FELT, { rim: 0.2, over: 0.05 })
  }

  /**
   * The pink back wall of the third house, which people see over the glass hall. The map has it as a wall between two houses,
   * and such a wall is blind up to the ridge. Here the upper part of it becomes a steep roof with one dormer.
   */
  function neighbour() {
    const top = NEIGHBOUR.eave
    const parts = [[[12.3, LINK.t1 + 0.1], [12.3, 3.05]], [[12.3, 3.05], [9.15, 3.05]], [[9.15, 3.05], [9.15, 0]]]
    parts.forEach(([left, right], i) => {
      blind(left, right, LINK.roof, top, NEIGHBOUR.colour)
      blind(right, left, LINK.roof, top, NEIGHBOUR.colour)
      const wall = wallFrom(left, right, 0)
      ctx.paint.box(wall, 0, wall.length, top - 0.35, top, 0, 0.3, WHITE)
      const high = i ? 28 : 28.3
      ctx.roof.surface = surfaceValue(ROOF.tin, seed)
      for (const side of [1, -1]) ctx.roof.poly([wall.at(0, top, 0.25), wall.at(wall.length, top, 0.25), wall.at(wall.length, high, -0.1), wall.at(0, high, -0.1)], [wall.n[0], 0.15, wall.n[1]].map((v) => v * side), METAL)
      ctx.roof.surface = 0
      if (i) return
      const m = wall.length - 3.9
      ctx.plaster.box(wall, m - 1.1, m + 1.1, top, top + 1.9, -0.1, 1, NEIGHBOUR.colour)
      ctx.plaster.poly([wall.at(m - 1.1, top + 1.9, 1), wall.at(m + 1.1, top + 1.9, 1), wall.at(m, top + 2.6, 1)], [wall.n[0], 0, wall.n[1]], NEIGHBOUR.colour)
      for (const k of [-1, 1]) ctx.snow.poly([wall.at(m + k * 1.3, top + 1.8, 1.2), wall.at(m, top + 2.68, 1.2), wall.at(m, top + 2.68, -0.1), wall.at(m + k * 1.3, top + 1.8, -0.1)], [wall.r[0] * k * 0.5, 1, wall.r[1] * k * 0.5], SNOW)
      pane(ctx, wall, m - 0.45, m + 0.45, top + 0.5, top + 1.6, random(), 0.7, 1.02)
      for (const x of [2.4, 6.6, 10]) {
        const s = wall.length - x
        face(ctx.paint, wall, s - 0.68, s + 0.68, 22, 23.75, WHITE, 0.03)
        pane(ctx, wall, s - 0.55, s + 0.55, 22.12, 23.62, random(), lit(), 0.045)
        if (!far) for (const u of [-0.55, 0, 0.55]) ctx.paint.box(wall, s + u - 0.03, s + u + 0.03, 22.12, 23.62, 0.03, 0.08, WHITE)
      }
    })
  }

  /** Estonian flag beside the door, as in the photo from 2017. */
  function flag() {
    if (far) return
    const wall = wallFrom([LINK.s0, t], [corner, t], base)
    const s = wall.length - 3.65
    ctx.metal.box(wall, s - 0.02, s + 0.02, 7.75, 7.79, 0.1, 1.6, METAL, { back: true })
    for (const [k, colour] of [['#2a6fb8'], ['#1b1b1d'], ['#e8e8e6']].map(([c], i) => [i, rgb(c)])) for (const side of [-1, 1]) {
      const [d0, d1] = [0.5 + k * 0.34, 0.5 + (k + 1) * 0.34]
      ctx.paint.poly([wall.at(s + side * 0.012, 6.35, d0), wall.at(s + side * 0.012, 6.35, d1), wall.at(s + side * 0.012, 7.75, d1), wall.at(s + side * 0.012, 7.75, d0)], [wall.r[0] * side, 0, wall.r[1] * side], colour)
    }
  }
}
