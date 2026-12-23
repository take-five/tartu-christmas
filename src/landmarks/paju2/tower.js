import * as THREE from 'three'
import { SNOW } from '../../city/building.js'
import { cells } from '../../city/fronts/cells.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { edge, offset } from '../../geo/polygon.js'
import { face, flat, pane, plainSeed } from '../parts/building.js'
import { facing } from '../parts/windowWall.js'
import { NORTH_EAST, TOWER, Y, head, sill } from './plan.js'
import { openingsOf } from './windows.js'

const PANELS = rgb('#c3c0c4')
const JOINT = rgb('#77757b')
const BRIGHT = rgb('#f4f1ea')
const FRAME = rgb('#26292d')
const STEEL = rgb('#8d9094')
const SOLAR = rgb('#141c2c')
const REVEAL = 0.16
const STRIP = 0.57
/** The highest storey has a café that is open late. A photo at dusk shows it lit. */
const LIT_BLOCK = 15

/** Wall `i` of the tower for a viewer in front of it. */
export const wallOf = (i, base) => facing(TOWER[(i + 1) % 4], TOWER[i], base)

export function tower(ctx, { base, far, random }) {
  for (let i = 0; i < 4; i++) {
    const wall = wallOf(i, base)
    const { openings, blank } = openingsOf(i)
    glazing(ctx, wall, openings, { y0: i === NORTH_EAST ? 6.5 : Y.skirt, far, random })
    strips(ctx, wall, openings, blank, random)
    ledge(ctx, wall, far)
  }
  roof(ctx, base, far)
}

/** Few people are at work on the evening before the holidays, and those on one storey sit together. */
function roomsOf(random) {
  const busy = new Map()
  return (o) => {
    if (!busy.has(o.n)) busy.set(o.n, random() < 0.3 ? 0.6 : 0.1)
    return random() < busy.get(o.n) ? random.range(0.45, 1) : 0.012
  }
}

function glazing(ctx, wall, openings, { y0, far, random }) {
  const box = { s0: 0, s1: wall.length, y0, y1: Y.top }
  const level = roomsOf(random)
  const parts = cells(box, openings.map((o) => ({ ...o, s: wall.length - o.x })))
  if (far) face(ctx.paint, wall, 0, wall.length, y0, Y.top, PANELS)
  for (const { o, ...cell } of parts) {
    const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
    if (!far) frameOf(ctx, wall, cell, [l, r, b, t])
    const d = far ? 0.03 : -REVEAL
    const bays = o.storeys > 1 ? Math.max(2, Math.round(o.w / 1.45)) : 1
    for (let k = 0; k < o.storeys; k++) {
      const [lit, seed] = [level(k ? { n: o.n + k } : o), plainSeed(random, false)]
      const light = o.n === LIT_BLOCK && bays > 9 ? [0.012, 0.9][k] : lit
      for (let j = 0; j < bays; j++) pane(ctx, wall, l + (o.w * j) / bays, l + (o.w * (j + 1)) / bays, b + (o.h * k) / o.storeys, b + (o.h * (k + 1)) / o.storeys, seed, light, d)
    }
    if (far) continue
    const bar = (s0, s1, h0, h1) => ctx.paint.box(wall, s0, s1, h0, h1, d, d + 0.07, FRAME)
    if (o.storeys > 1) {
      bar(l, r, b + o.h / 2 - 0.05, b + o.h / 2 + 0.05)
      for (let j = 1; j < bays; j++) bar(l + (o.w * j) / bays - 0.035, l + (o.w * j) / bays + 0.035, b, t)
    } else if (o.w > 2) bar(l + o.w * 0.36 - 0.04, l + o.w * 0.36 + 0.04, b, t)
  }
}

/** The wall around one window, and the dark metal in the depth of the opening. */
function frameOf(ctx, wall, cell, [l, r, b, t]) {
  const put = (s0, s1, y0, y1) => s1 - s0 > 0.005 && y1 - y0 > 0.005 && face(ctx.paint, wall, s0, s1, y0, y1, PANELS)
  put(cell.s0, l, cell.y0, cell.y1)
  put(r, cell.s1, cell.y0, cell.y1)
  put(l, r, cell.y0, b)
  put(l, r, t, cell.y1)
  // Joints of the metal panels, one upright and one level for each window.
  face(ctx.paint, wall, cell.s0, cell.s0 + 0.025, cell.y0, cell.y1, JOINT, 0.012)
  face(ctx.paint, wall, cell.s0, cell.s1, cell.y0, cell.y0 + 0.025, JOINT, 0.012)
  const jamb = (p, q, n) => ctx.paint.poly([wall.at(...p, 0), wall.at(...q, 0), wall.at(...q, -REVEAL), wall.at(...p, -REVEAL)], n, FRAME)
  const [x, , z] = [wall.r[0], 0, wall.r[1]]
  jamb([l, b], [l, t], [x, 0, z])
  jamb([r, b], [r, t], [-x, 0, -z])
  jamb([l, b], [r, b], [0, 1, 0])
  jamb([l, t], [r, t], [0, -1, 0])
}

/**
 * Bright panels run from a window down to the storey below, or only through the gap between two storeys.
 * Photos show the kind of pattern. The place of each panel is a guess.
 */
function strips(ctx, wall, openings, blank, random) {
  const rects = openings.map((o) => [o.x - o.w / 2, o.x + o.w / 2, o.y, o.y + o.h])
  const free = (x, y0, y1) => rects.every(([a, b, c, d]) => x + STRIP < a + 0.01 || x > b - 0.01 || y1 < c + 0.01 || y0 > d - 0.01)
  const put = (x, y0, y1) => face(ctx.paint, wall, wall.length - x - STRIP, wall.length - x, y0, y1, BRIGHT, 0.025)
  for (const { x, w, n, storeys } of openings) {
    if (storeys > 1 || n < 3) continue
    const kind = random()
    // The windows of the even storeys stand further to the right, and their right half is beside the window below.
    const at = x - w / 2 + (n % 2 ? 0 : w - STRIP)
    const [gap, half] = [[head(n - 1), sill(n)], [(sill(n - 1) + head(n - 1)) / 2, sill(n)]]
    if (kind < 0.3 && free(at, ...half)) put(at, ...half)
    else if (kind < 0.6 && free(at, ...gap)) put(at, ...gap)
  }
  for (const { x, w, n } of openings) if (n === 16 && random() < 0.6) put(x - w / 2, head(16) + 0.02, Y.top - 0.02)
  for (const x of blank) for (let n = 15; n > 3; n--) if (random() < 0.45) put(x + (n % 2) * 0.6, sill(n) - 0.6, head(n) - 0.6)
}

/** Steel rail on brackets below the edge of the roof. */
function ledge(ctx, wall, far) {
  const L = wall.length
  ctx.metal.box(wall, -0.8, L + 0.8, Y.ledge, Y.ledge + 0.1, 0.8, 0.9, STEEL, { back: true })
  if (far) return
  for (let s = 0.9; s < L; s += 1.9) ctx.metal.box(wall, s - 0.03, s + 0.03, Y.ledge, Y.ledge + 0.09, 0, 0.8, STEEL)
}

function roof(ctx, base, far) {
  const inner = offset(TOWER, -0.3)
  flat(ctx.snow, inner, base + Y.roof, SNOW)
  TOWER.forEach((_, i) => {
    const j = (i + 1) % 4
    const { normal: n } = edge(TOWER, i)
    const at = (ring, k, y) => [ring[k][0], base + y, ring[k][1]]
    ctx.snow.poly([at(TOWER, i, Y.top), at(TOWER, j, Y.top), at(inner, j, Y.top), at(inner, i, Y.top)], [0, 1, 0], SNOW)
    ctx.paint.poly([at(inner, i, Y.roof), at(inner, j, Y.roof), at(inner, j, Y.top), at(inner, i, Y.top)], [-n[0], 0, -n[1]], PANELS)
    // The red lights warn aircraft. A photo at dusk shows them on the corners.
    ctx.glow.add(new THREE.OctahedronGeometry(0.22), new THREE.Matrix4().makeTranslation(TOWER[i][0], base + Y.top + 0.5, TOWER[i][1]), [2.6, 0.25, 0.2])
    ctx.metal.box(wallOf(i, base), wallOf(i, base).length - 0.18, wallOf(i, base).length - 0.1, Y.top, Y.top + 0.4, -0.16, -0.08, STEEL, { back: true })
  })
  machines(ctx, base, far)
}

/** Rows of solar panels under a little snow, and the cooling machines, as the aerial photo shows them. */
function machines(ctx, base, far) {
  const wall = wallOf(NORTH_EAST, base)
  for (const [s, p, w, d, h] of [[13, 3, 2.4, 1.6, 1.5], [16.5, 3.6, 2.4, 1.6, 1.5], [20, 3, 3, 2, 1.9], [24.5, 3.4, 2.4, 1.6, 1.5]]) {
    ctx.metal.box(wall, s, s + w, Y.roof, Y.roof + h, -p - d, -p, STEEL, { back: true })
  }
  if (far) return
  for (let p = 7; p < 15; p += 1.5) {
    const cut = (p - 1) * 0.95
    ctx.metal.box(wall, 5 + cut * 0.35, wall.length - 6 - cut * 0.75, Y.roof + 0.1, Y.roof + 0.4, -p - 0.9, -p, SOLAR, { back: true })
  }
}
