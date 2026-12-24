import { rgb } from '../../geo/MeshBuilder.js'
import { opening, windowFrame } from '../facade.js'
import { between, courses } from '../fronts/ornaments.js'
import { PORTAL, mainDoor } from './door.js'
import { GOLDEN } from './lights.js'
import { BAND, COLOURS, EAVE, FIELD_TOP, FLOORS, FOOT, LEDGE, PLINTH, RED_TOP, planOf } from './plan.js'
import { curve, strip } from './relief.js'

const SNOW = rgb('#c9d2e0')
const { white, pink, red, joint, stone, board, frame, groove, iron } = COLOURS
/** How far the white plaster, the frames and the large pilasters stand out from the pink fields. */
const [RAISED, SURROUND, LARGE] = [0.06, 0.1, 0.24]
const JOINTS = 0.47

/**
 * One wall with its windows. `isFront` adds the door and the curved hoods, and `detail` the small ornaments.
 * A pink field is the wall itself, and the white plaster around it is raised.
 */
export function addWall(ctx, wall, { isFront, detail }, random) {
  const plan = planOf(wall)
  const box = (s0, s1, y0, y1, d0, d1, colour) => ctx.plaster.box(wall, s0, s1, y0, y1, d0, d1, colour)
  const light = () => (random() < 0.7 ? random.range(0.5, 1) : 0.02)
  const { columns } = plan
  const middle = (columns.length - 1) / 2
  const edges = [0, ...columns.slice(1).map((c, k) => (c.s + columns[k].s) / 2), wall.length]
  const gaps = []

  columns.forEach((column, k) => {
    const { s, w: field, inMiddle } = column
    const [ground, ...upper] = FLOORS
    const isDoor = isFront && k === middle
    const cell = { s0: edges[k], s1: edges[k + 1], y0: ground.y0, y1: ground.y1 }
    if (isDoor) mainDoor(ctx, wall, cell, s, random, detail)
    else {
      const o = { s, ...ground }
      opening(ctx, wall, cell, o, red, light(), random)
      windowFrame(ctx, wall, o, frame)
      groundWindow(box, ctx, wall, o, detail)
    }
    gaps.push([s - (isDoor ? PORTAL : 1.07), s + (isDoor ? PORTAL : 1.07)])
    for (const [i, floor] of upper.entries()) {
      const o = { s, ...floor }
      opening(ctx, wall, { ...floor, s0: s - field / 2, s1: s + field / 2 }, o, pink, light(), random)
      windowFrame(ctx, wall, o, frame)
      upperWindow(box, ctx, wall, o)
      const isMiddleOfThree = [1, middle, columns.length - 2].includes(k)
      if (detail && isMiddleOfThree && i) keystone(ctx, wall, s, o.y + o.h + 0.06)
      if (detail && !inMiddle) box(s - 0.62, s + 0.62, i ? 9.52 : 8.08, i ? 9.82 : 8.32, 0, 0.02, groove)
    }
    if (inMiddle) {
      ctx.plaster.poly([wall.at(s - field / 2, BAND[0]), wall.at(s + field / 2, BAND[0]), wall.at(s + field / 2, BAND[1]), wall.at(s - field / 2, BAND[1])], [wall.n[0], 0, wall.n[1]], pink)
      if (isFront) hood(ctx, wall, s, detail)
    } else {
      box(s - field / 2, s + field / 2, ...BAND, 0, RAISED, white)
      box(s - 1.05, s + 1.05, 8.74, 9.02, RAISED, RAISED + 0.02, pink)
    }
    if (isFront) lights(ctx.bulbs, wall, s, field)
  })

  const fields = columns.map(({ s, w }) => [s - w / 2, s + w / 2])
  const stripes = plan.stripes.map((s) => [s - 0.14, s + 0.14])
  for (const [a, b] of stripes) ctx.plaster.poly([wall.at(a, LEDGE), wall.at(b, LEDGE), wall.at(b, FIELD_TOP), wall.at(a, FIELD_TOP)], [wall.n[0], 0, wall.n[1]], pink)
  for (const [a, b] of between([...fields, ...stripes], 0, wall.length)) ctx.plaster.box(wall, a, b, LEDGE, FIELD_TOP, 0, RAISED, white, { back: true })
  box(0, wall.length, FIELD_TOP, EAVE, 0, RAISED, white)
  // Rows of plaster that look like large stones, with dark joints.
  courses(ctx, wall, { from: PLINTH + JOINTS, to: RED_TOP - 0.2, step: JOINTS }, joint, () => gaps)

  for (const s of plan.pilasters) largePilaster(box, s, plan.half, detail)
  if (detail) for (let s = 0.24; s < wall.length; s += 0.48) box(s - 0.11, s + 0.11, EAVE - 0.08, EAVE + 0.09, 0.16, 0.42, white)
  for (const s of plan.pipes) pipe(ctx, wall, s, s < wall.length / 2 ? -0.5 : 0.5)
}

/** White pilasters beside the window, a beam above it, and a white frame around the cellar opening below it. */
function groundWindow(box, ctx, wall, { s, w, y, h }, detail) {
  const [inner, outer] = [w / 2, 1.07]
  for (const side of [-1, 1]) {
    const pair = (a, b) => [s + side * a, s + side * b].toSorted((p, q) => p - q)
    box(...pair(inner, outer), y - 0.06, RED_TOP, 0, 0.1, white)
    box(...pair(inner, outer + 0.03), FOOT, y - 0.25, 0, 0.16, white)
    if (!detail) continue
    box(...pair(inner + 0.05, outer), 4.24, RED_TOP, 0.1, 0.16, white)
    for (const k of [0.1, 0.17, 0.24]) box(...pair(inner + k - 0.018, inner + k + 0.018), y + 0.05, 4.2, 0.1, 0.13, white)
  }
  box(s - inner, s + inner, y + h, RED_TOP, 0, 0.08, white)
  box(s - 1.17, s + 1.17, y - 0.25, y - 0.06, 0, 0.25, white)
  ctx.snow.box(wall, s - 1.13, s + 1.13, y - 0.06, y - 0.01, 0.1, 0.23, SNOW)
  box(s - inner, s + inner, FOOT, y - 0.25, 0, 0.08, board)
}

function upperWindow(box, ctx, wall, { s, w, y, h }) {
  const [inner, outer, top] = [w / 2, w / 2 + 0.28, y + h]
  box(s - outer, s - inner, y, top + 0.24, 0, SURROUND, white)
  box(s + inner, s + outer, y, top + 0.24, 0, SURROUND, white)
  box(s - inner, s + inner, top, top + 0.24, 0, SURROUND, white)
  box(s - outer - 0.1, s + outer + 0.1, y - 0.18, y, 0, 0.2, white)
  ctx.snow.box(wall, s - outer - 0.07, s + outer + 0.07, y, y + 0.045, 0, 0.18, SNOW)
}

function keystone(ctx, wall, s, y) {
  ctx.plaster.box(wall, s - 0.13, s + 0.13, y, y + 0.32, SURROUND, SURROUND + 0.06, white)
}

/** A curved ledge over a window of the second floor, on two white posts, with a pink field between them. */
function hood(ctx, wall, s, detail) {
  const [y, half, rise, thick, d, count] = [8.45, 1.12, 0.58, 0.15, 0.32, detail ? 10 : 6]
  const under = curve([s, y], [half, rise], Math.PI, 0, count)
  const over = curve([s, y], [half + 0.02, rise + thick], Math.PI, 0, count)
  const out = [wall.n[0], 0, wall.n[1]]
  for (const side of [-1, 1]) ctx.plaster.box(wall, s + side * 0.78 - 0.13, s + side * 0.78 + 0.13, 7.86, y - 0.12, 0, 0.12, white)
  ctx.plaster.box(wall, s - half, s + half, y - 0.12, y, 0, d, white)
  for (let k = 0; k < count; k++) {
    const [a, b, p, q] = [under[k], under[k + 1], over[k], over[k + 1]]
    ctx.plaster.poly([wall.at(...a, d), wall.at(...b, d), wall.at(...q, d), wall.at(...p, d)], out, white)
    ctx.plaster.poly([wall.at(...a, 0), wall.at(...b, 0), wall.at(...b, d), wall.at(...a, d)], [0, -1, 0], white)
    const t = (k + 0.5) / count - 0.5
    const up = Math.cos(t * 1.6)
    ctx.snow.poly([wall.at(...p, 0), wall.at(...q, 0), wall.at(...q, d + 0.01), wall.at(...p, d + 0.01)], [wall.r[0] * Math.sin(t * 1.6), up, wall.r[1] * Math.sin(t * 1.6)], SNOW)
  }
}

/** A pilaster with a base and a capital with leaves and two scrolls. */
function largePilaster(box, s, half, detail) {
  box(s - half, s + half, LEDGE, FIELD_TOP + 0.3, RAISED, LARGE, white)
  box(s - half - 0.07, s + half + 0.07, LEDGE, LEDGE + 0.22, RAISED, LARGE + 0.06, white)
  box(s - half - 0.1, s + half + 0.1, 13.12, FIELD_TOP + 0.36, RAISED, LARGE + 0.14, white)
  if (!detail) return box(s - half - 0.04, s + half + 0.04, 12.2, 13.12, RAISED, LARGE + 0.08, white)
  box(s - half - 0.03, s + half + 0.03, 12.12, 12.2, RAISED, LARGE + 0.05, white)
  for (const [row, count, out] of [[0, 4, 0.05], [1, 3, 0.08]]) for (let k = 0; k < count; k++) {
    const [m, y, w] = [s + ((k + 0.5) / count - 0.5) * 2 * half, 12.24 + row * 0.32, half / count - 0.03]
    box(m - w, m + w, y, y + 0.2, LARGE, LARGE + out, white)
    box(m - w * 0.7, m + w * 0.7, y + 0.2, y + 0.29, LARGE, LARGE + out + 0.05, white)
  }
  for (const side of [-1, 1]) box(s + side * half - 0.13, s + side * half + 0.13, 12.86, 13.1, RAISED, LARGE + 0.12, white)
}

/** A rain pipe that goes out to the gutter at its top. `turn` is how far it moves along the wall there. */
function pipe(ctx, wall, s, turn) {
  ctx.metal.box(wall, s - 0.055, s + 0.055, 0.25, 13.2, 0.12, 0.23, iron)
  strip(ctx.metal, wall, [[s, 13.16], [s + turn, 14.3]], 0.11, 0.6, iron)
  ctx.metal.box(wall, s + turn - 0.16, s + turn + 0.16, 14.3, 14.66, 0.55, 0.83, iron)
}

/** Bulbs around each pink field, as in the Decembers of 2023, 2024 and 2025. */
function lights(bulbs, wall, s, field) {
  const [a, b, d] = [s - field / 2, s + field / 2, RAISED + 0.05]
  bulbs.line([wall.at(a, LEDGE + 0.1, d), wall.at(a, FIELD_TOP, d), wall.at(b, FIELD_TOP, d), wall.at(b, LEDGE + 0.1, d)], 0.2, GOLDEN, 0.028)
}
