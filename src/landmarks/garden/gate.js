import * as THREE from 'three'
import { SURFACE, surfaceValue } from '../../city/wallSurfaces.js'
import { rgb, wallFrame } from '../../geo/MeshBuilder.js'
import { pierced, reveal, shifted, snowOn } from '../gothic.js'
import { SERIF } from '../parts/glyphs.js'
import { lettering } from '../parts/lettering.js'
import { face } from '../parts/building.js'

// The gate on Lai and the wall along the street. The line of the wall is from the map. The sizes of the gate are
// counted from its steps and from a person on a photo.
const CORNERS = [[-113.3, -404], [-71.1, -419], [-55.8, -429], [-20.9, -452.5]]
/** The second opening, for the path to the beds. */
const OPENING = [-77.1, -416.9]

const PLASTER = rgb('#dcc3ae')
const MOULD = rgb('#cbb09b')
const PINK = rgb('#c99a8c')
const WORN = rgb('#9f8a7e')
const DARK = rgb('#3a332f')
const IRON = rgb('#17181a')
const THICK = 0.3
const HALF = 3.6
const MIDDLE = 1.85
const [LOW, SIDE, HIGH] = [-0.7, 3.25, 4.95]
const ARCH = { s: 0, w: 2.15, y: LOW, h: 3.35, rise: 0.36 }
const DOORS = [-2.75, 2.75].map((s) => ({ s, w: 0.72, y: LOW, h: 2.85, rise: 0.12 }))
const WALL = 1.95

const ALONG = [0.8316, -0.5554]
const STREET = [0.5554, 0.8316]
const at = (s, d) => [-55.8 + ALONG[0] * s + STREET[0] * d, -429 + ALONG[1] * s + STREET[1] * d]
export const gateRing = [at(-HALF, 0.6), at(HALF, 0.6), at(HALF, -0.6), at(-HALF, -0.6)]

export function gate(ctx, site) {
  const base = site.ground(...at(0, 1.4))
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.35)
  portal(ctx, site, base)
  walls(ctx, site)
  ctx.plaster.surface = 0
}

function portal(ctx, { far }, base) {
  const front = wallFrame([-55.8, -429], ALONG, STREET, base)
  const back = wallFrame([-55.8, -429], ALONG.map((v) => -v), STREET.map((v) => -v), base)
  const round = (o) => ({ ...o, arc: far ? 4 : 10 })
  for (const frame of [front, back]) {
    const wall = shifted(frame, THICK)
    const forward = shifted(wall, 0.12)
    const doors = frame === front ? DOORS : DOORS.toReversed().map((o) => ({ ...o, s: -o.s }))
    for (const [k, [a, b]] of [[-HALF, -MIDDLE], [MIDDLE, HALF]].entries()) {
      pierced(ctx.plaster, wall, [a, b], [LOW, SIDE], [round(doors[k])], PLASTER)
      reveal(ctx.plaster, wall, round(doors[k]), THICK, PLASTER, { sill: false })
      ctx.plaster.box(wall, a - (k ? 0 : 0.2), b + (k ? 0.2 : 0), 2.85, 2.98, 0, 0.14, MOULD)
    }
    pierced(ctx.plaster, forward, [-MIDDLE, MIDDLE], [LOW, HIGH], [round(ARCH)], PLASTER)
    reveal(ctx.plaster, forward, round(ARCH), THICK + 0.12, PLASTER, { sill: false })
    for (const k of [-1, 1]) face(ctx.plaster, wallFrame(at(k * MIDDLE, 0), STREET, ALONG.map((v) => v * k), base), -THICK - 0.12, THICK + 0.12, LOW, HIGH, PLASTER)
    ctx.plaster.box(forward, -MIDDLE - 0.14, MIDDLE + 0.14, 4.28, 4.42, 0, 0.14, MOULD)
    ctx.plaster.box(forward, -MIDDLE - 0.28, MIDDLE + 0.28, 4.42, 4.56, 0, 0.28, MOULD)
    snowOn(ctx, forward, -MIDDLE - 0.26, MIDDLE + 0.26, 4.56, 0, 0.26, 0.05)
  }
  snowOn(ctx, front, -MIDDLE, MIDDLE, HIGH, -THICK - 0.12, THICK + 0.12)
  for (const [a, b] of [[-HALF, -MIDDLE], [MIDDLE, HALF]]) snowOn(ctx, front, a, b, SIDE, -THICK, THICK)
  for (const k of [-1, 1]) face(ctx.plaster, wallFrame(at(k * HALF, 0), STREET, ALONG.map((v) => v * k), base), -THICK, THICK, LOW, SIDE, PLASTER)

  const street = shifted(front, THICK + 0.12)
  ctx.plaster.box(street, -1.15, 1.15, 3.78, 4.04, 0, 0.03, MOULD)
  lettering(ctx.paint, street, 'HORTUS BOTANICUS A.D.1803', { s: 0, y: 3.83, height: 0.16, width: 2.15, weight: 0.15, d: 0.032, depth: 0.012, colour: DARK, font: SERIF, sides: false })
  for (const s of [-1.5, 1.5]) lantern(ctx, street, s, far)
  ctx.field.add(...front.at(0, 2.6, -THICK - 1.4), '#ffb469', 9, 9)

  for (const o of DOORS) {
    ctx.colliders.push({ from: at(o.s - o.w / 2, 0), to: at(o.s + o.w / 2, 0), r: 0.08 })
    if (far) continue
    for (let k = 0; k <= 6; k++) ctx.metal.box(front, o.s - o.w / 2 + (o.w * k) / 6 - 0.011, o.s - o.w / 2 + (o.w * k) / 6 + 0.011, 0.45, 2.2, -0.011, 0.011, IRON, { back: true })
    for (const y of [0.5, 1.2, 1.3, 2.05]) ctx.metal.box(front, o.s - o.w / 2, o.s + o.w / 2, y, y + 0.025, -0.012, 0.012, IRON, { back: true })
    for (let k = 0; k < 3; k++) ctx.plaster.box(front, o.s - 0.5, o.s + 0.5, LOW, 0.15 * (3 - k), 0, THICK + 0.25 * (k + 1), WORN)
  }
  if (!far) ctx.metal.box(street, -1.72, -1.3, 1.25, 1.55, 0, 0.03, IRON)

  const edges = [-HALF, ...[DOORS[0], ARCH, DOORS[1]].flatMap((o) => [o.s - o.w / 2, o.s + o.w / 2]), HALF]
  for (let k = 0; k < edges.length; k += 2) ctx.colliders.push({ ring: [at(edges[k], 0.45), at(edges[k + 1], 0.45), at(edges[k + 1], -0.45), at(edges[k], -0.45)] })
}

/** Black lantern with four panes on a bracket. */
function lantern(ctx, wall, s, far) {
  const [x, y, z] = wall.at(s, 3.55, 0.42)
  const m = new THREE.Matrix4().makeTranslation(x, y, z)
  ctx.glow.add(new THREE.CylinderGeometry(0.17, 0.1, 0.42, 4, 1), m, [4.2, 2.5, 1.1])
  ctx.metal.add(new THREE.ConeGeometry(0.23, 0.22, 4), new THREE.Matrix4().makeTranslation(x, y + 0.32, z), IRON)
  if (!far) {
    ctx.metal.box(wall, s - 0.025, s + 0.025, 2.75, 3.35, 0, 0.05, IRON)
    ctx.metal.box(wall, s - 0.02, s + 0.02, 3.26, 3.32, 0, 0.44, IRON)
    ctx.metal.add(new THREE.SphereGeometry(0.05, 6, 4), new THREE.Matrix4().makeTranslation(x, y + 0.46, z), IRON)
  }
  ctx.field.add(...wall.at(s, 3.4, 0.9), '#ffb469', 7, 9)
}

/** The pink wall goes down with the street in steps, and its plaster is worn at the foot. */
function walls(ctx, { far, ground }) {
  for (let i = 1; i < CORNERS.length; i++) {
    const [a, b] = [CORNERS[i - 1], CORNERS[i]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const r = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const n = [-r[1], r[0]]
    const point = (s) => [a[0] + r[0] * s, a[1] + r[1] * s]
    const spots = i === 1 ? (([x, z]) => {
      const s = (x - a[0]) * r[0] + (z - a[1]) * r[1]
      return [[0, s - 1.35], [s + 1.35, length]]
    })(OPENING) : [i === 2 ? [0, length - HALF] : [HALF, length]]
    for (const [s0, s1] of spots) {
      ctx.colliders.push({ from: point(s0), to: point(s1), r: 0.2 })
      const count = Math.max(1, Math.round((s1 - s0) / (far ? 9 : 3)))
      for (let k = 0; k < count; k++) {
        const [u, v] = [s0 + ((s1 - s0) * k) / count, s0 + ((s1 - s0) * (k + 1)) / count]
        const soil = [u, v].flatMap((s) => [-1, 1].map((d) => ground(point(s)[0] + n[0] * d, point(s)[1] + n[1] * d)))
        const wall = wallFrame(a, r, n, Math.max(...soil))
        const foot = Math.min(...soil) - Math.max(...soil) - 0.3
        ctx.plaster.box(wall, u, v, foot, 0.55, -0.19, 0.19, WORN, { back: true })
        ctx.plaster.box(wall, u, v, 0.55, WALL, -0.18, 0.18, PINK, { back: true })
        ctx.plaster.box(wall, u, v, WALL, WALL + 0.07, -0.24, 0.24, MOULD, { back: true })
        snowOn(ctx, wall, u, v, WALL + 0.07, -0.23, 0.23, 0.08)
      }
    }
  }
}
