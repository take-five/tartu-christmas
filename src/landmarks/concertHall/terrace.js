import * as THREE from 'three'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { across, boxRing } from '../masonry.js'
import { columnAt, face } from '../parts/building.js'
import { paving as brickPaving } from '../parts/paving.js'
import { blockLine, railing } from '../parts/railing.js'
import { disc, paving, poster } from '../parts/shapes.js'
import { lerp, steps } from '../parts/span.js'
import { stoneWall } from '../parts/stoneWall.js'
import { BOX, FLIGHTS, PARAPET, STAIRS, STEPS, TERRACE, TOP, terraceAt } from './plan.js'

const CONCRETE = rgb('#55544f')
const TREAD = rgb('#a9a7a2')
const STEEL = rgb('#a3aab0')
const IRON = rgb('#23282b')
const GREEN = rgb('#1f4a37')
const ORANGE = rgb('#e8803a')
const BRICKS = { colour: rgb('#a89c95'), surface: surfaceValue(SURFACE.brick, 0.3) }
const AMBER = [4.6, 2.6, 0.95]

/** The way from the pavement to the doors: stairs between stone walls, the walls of the lawn, and small things beside them. */
export function terrace(ctx, { frame, ground, far }) {
  const floor = terraceAt(ground)
  const spot = (s, d) => {
    const [x, , z] = frame.at(s, 0, d)
    return { x, z }
  }
  const groundAt = (s, d) => {
    const { x, z } = spot(s, d)
    return ground(x, z)
  }
  const { s0, s1, foot, bottom, wall } = STAIRS

  stairs()
  floors()
  parapets()
  lawnWalls()
  handrail()
  globes(-33.2, -17.6)
  for (const [s, d] of [[-38.7, -16.6], [-37.4, -17.2]]) board(s, d)
  chair(-42.6, 4.4)

  function stairs() {
    // The lowest step goes into the ground.
    for (const { d0, d1, y } of STEPS) ctx.plaster.box(frame, s0, s1, y - (d1 === foot ? 0.8 : 0.2), y, d0 - 0.05, d1, CONCRETE, { topColour: TREAD })
    // The cap of a side wall has three slopes with a small step between them.
    const at = [foot + 0.35, -19.2, -22.9, TOP - 2]
    const tops = [[bottom + 0.75, 11.95], [12.2, 13.45], [13.7, PARAPET]]
    const line = (s, low) => tops.flatMap(([a, b], i) => [{ ...spot(s, at[i]), top: a, foot: low(s, at[i]) }, { ...spot(s, at[i + 1]), top: b, foot: low(s, at[i + 1]) }])
    stoneWall(ctx, line(s0 - wall / 2, () => bottom - 1), { half: wall / 2 })
    stoneWall(ctx, line(s1 + wall / 2, () => bottom - 1), { half: wall / 2 })
  }

  function floors() {
    const step = far ? 20 : 1.6
    const [a, b, p0, p1] = BOX
    const level = { ground: floor, lift: 0, colour: TREAD, step }
    paving(ctx.paint, frame, { s0: a + 0.1, s1: b, d0: -p0 - 5, d1: -p0, ...level })
    paving(ctx.paint, frame, { s0: s0, s1: s1, d0: -p0, d1: TOP, ...level })
    paving(ctx.paint, frame, { s0: a + 0.1, s1: a + 4.3, d0: -p1, d1: -p0 - 5, ...level })
    paving(ctx.paint, frame, { s0: a + 4.3, s1: b, d0: -p1, d1: -p1 + 4.5, ...level })
    // Pavement of small bricks between the stairs and the street.
    const yard = [[-45.7, foot], [-41.1, foot], [-41.2, -7], [-40.8, -5.4], [-42.4, -3.9], [-45.8, -3.4], [-48.4, -4.2], [-49.8, -6], [-50.2, -8.4], [-50.2, -15.5], [-46.4, -15.5]]
    brickPaving(ctx, yard.map(([s, d]) => Object.values(spot(s, d))), ground, BRICKS, { steep: true })
  }

  /** Low walls that carry the columns, along the stairs side and along the street until the ground reaches the terrace. */
  function parapets() {
    const p0 = BOX[2]
    const front = [s1 + wall, -35].map((s) => ({ ...spot(s, -p0 - 0.35), top: PARAPET, foot: TERRACE - 1.2 }))
    stoneWall(ctx, front, { half: 0.3 })
    const street = steps(-TOP + 2, 62, 6).map((p) => ({ ...spot(s0 - wall / 2, -p), top: PARAPET, foot: groundAt(-48, -p) - 1.2 }))
    stoneWall(ctx, street, { half: wall / 2 })
  }

  /** One wall below the lawn at the driveway, and a curved one above it before the restaurant. */
  function lawnWalls() {
    const low = [[s1 + 0.4, foot + 0.5], [-40.9, -10], [-40.5, -6.8], [-39, -5], [-36, -4.3], [-31, -3.4], [-25, -2.2], [-19, -1.2], [-14, -0.7], [-9.8, -0.9]]
    stoneWall(ctx, low.map(([s, d], i) => {
      const inside = i < 3 ? groundAt(s + 1.6, d - 0.4) : groundAt(s + 0.2, d - 1.6)
      return { ...spot(s, d), top: Math.max(inside + 0.15, groundAt(s, d + 1) + 0.45), foot: groundAt(s, d) - 1 }
    }))
    const high = [[-12.4, -9.2], [-17, -10.2], [-22, -11.2], [-27, -12.3], [-30.5, -13.9], [-33, -16.4], [-34.6, -20], [-35, -24], [-35, -28.45]]
    stoneWall(ctx, high.map(([s, d]) => ({ ...spot(s, d), top: PARAPET + 0.15, foot: groundAt(s, d) - 1.2 })))
  }

  /** Two steel rails in the middle of the stairs, on both sides of their posts. */
  function handrail() {
    const along = across(frame)
    for (const { d0, d1, y0, y1 } of FLIGHTS) {
      const [a, b] = [-d1 - 0.1, -d0 + 0.3]
      const height = (p) => lerp(y0, y1, Math.min(1, Math.max(0, (p + d1) / (d1 - d0))))
      for (const s of [-43.17, -42.93]) railing(ctx, along, { s0: a, s1: b, d: s, height, posts: 1.6, post: 0.02, top: 0.95, rails: [[0.35, 0.025], [0.65, 0.025], [0.98, 0.045]], colour: STEEL, far })
      blockLine(ctx, along, a, b, -43.05, 0.12)
    }
  }

  /** Post with five amber globes. */
  function globes(s, d) {
    const { x, z } = spot(s, d)
    const y = groundAt(s, d)
    columnAt(ctx.metal, [x, y - 0.2, z], y + 3.5, 0.06, IRON, far ? 4 : 8)
    const ball = new THREE.SphereGeometry(0.19, far ? 6 : 12, far ? 4 : 8)
    for (const [ds, dd, h] of [[0, 0, 3.7], [0.45, 0, 3.2], [-0.45, 0, 3.2], [0, 0.45, 3.2], [0, -0.45, 3.2]]) {
      const at = frame.at(s + ds, y + h, d + dd)
      ctx.glow.add(ball, new THREE.Matrix4().makeTranslation(...at), AMBER)
    }
    ctx.metal.box(frame, s - 0.45, s + 0.45, y + 2.95, y + 3, d - 0.02, d + 0.02, IRON, { back: true })
    ctx.metal.box(frame, s - 0.02, s + 0.02, y + 2.95, y + 3, d - 0.45, d + 0.45, IRON, { back: true })
    ctx.field.add(x, y + 3.4, z, '#ffb45c', 40, 17)
    ctx.colliders.push({ x, z, r: 0.2 })
  }

  /** Green board for posters with a round top. The pictures are abstract. */
  function board(s, d) {
    const y = groundAt(s, d)
    for (const k of [-0.55, 0.55]) ctx.metal.box(frame, s + k - 0.05, s + k + 0.05, y - 0.4, y + 2.1, d - 0.12, d + 0.02, GREEN, { back: true })
    poster(ctx, frame, { s0: s - 0.42, s1: s + 0.42, y0: y + 0.65, y1: y + 1.95, d: d - 0.1, depth: 0.1, picture: 'tree', back: true })
    disc(ctx.metal, frame, { s, y: y + 2.1, r: 0.6, from: 0, to: 180, d, colour: GREEN, parts: 16 })
    ctx.colliders.push({ from: Object.values(spot(s - 0.55, d - 0.05)), to: Object.values(spot(s + 0.55, d - 0.05)), r: 0.1 })
  }

  /** Orange metal chair with many legs, a work of art at the driveway. One photo shows it, and its place is a guess from that photo. */
  function chair(s, d) {
    const y = groundAt(s, d)
    ctx.plaster.box(frame, s - 0.7, s + 0.7, y - 0.4, y + 0.15, d - 0.6, d + 0.6, CONCRETE, { back: true, topColour: TREAD })
    const legs = far ? [[-0.4, 0], [0.4, 0]] : [[-0.42, 0.25], [-0.15, 0.32], [0.15, 0.32], [0.42, 0.25], [-0.42, -0.25], [0.42, -0.25]]
    for (const [a, b] of legs) ctx.paint.box(frame, s + a - 0.05, s + a + 0.05, y + 0.15, y + 0.95, d + b - 0.05, d + b + 0.05, ORANGE, { back: true })
    ctx.paint.box(frame, s - 0.55, s + 0.55, y + 0.85, y + 0.98, d - 0.4, d + 0.4, ORANGE, { back: true })
    ctx.paint.box(frame, s - 0.35, s + 0.35, y + 1.15, y + 1.28, d - 0.36, d - 0.24, ORANGE, { back: true })
    ctx.paint.box(frame, s - 0.07, s + 0.07, y + 0.95, y + 1.9, d - 0.37, d - 0.23, ORANGE, { back: true })
    ctx.paint.box(frame, s - 0.3, s + 0.1, y + 1.8, y + 1.94, d - 0.37, d - 0.23, ORANGE, { back: true })
    ctx.colliders.push({ ring: boxRing(frame, s - 0.7, s + 0.7, d - 0.6, d + 0.6) })
  }
}

/** Panel for the name of the next concert, between two columns above the stairs. Its text is only lines. */
export function banner(ctx, wall, s0, s1, y0, y1, d) {
  ctx.paint.box(wall, s0, s1, y0, y1, d - 0.03, d, rgb('#3d93bf'), { back: true })
  for (const [a, b, y] of [[0.2, 0.8, 0.66], [0.27, 0.73, 0.42], [0.35, 0.65, 0.2]]) face(ctx.paint, wall, lerp(s0, s1, a), lerp(s0, s1, b), lerp(y0, y1, y), lerp(y0, y1, y + 0.1), rgb('#dfe9ee'), d + 0.012)
}
