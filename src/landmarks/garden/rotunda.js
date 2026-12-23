import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { lid, ngon, side, skirt } from '../classic.js'
import { snowOn } from '../gothic.js'
import { columnAt } from '../parts/building.js'

// Open pavilion on the island of the pond, after two photos. The outline is from the map. The heights are
// counted from the steps on a photo, so they can be wrong by about 0.3 m.
const CENTRE = [-33.1, -578.6]
const TURN = Math.atan2(-576.1 + 578.6, -32 + 33.1)
/** The side to the bridge and the opposite side have no bench. */
const TO_BRIDGE = [-0.9, 0.43]
const WHITE = rgb('#ece9e2')
const SHADE = rgb('#d5d2cb')
const PLANK = rgb('#4a3529')
const RISER = rgb('#38281f')
const SNOW = rgb('#c9d2e0')
const STEP = 0.15
const FLOOR = 3 * STEP
const RADII = [3.35, 2.98, 2.62]
const [COLUMNS, BEAM, EAVES] = [2.2, FLOOR + 2.35, FLOOR + 2.8]

const ring = (r) => ngon(CENTRE, r, 6, TURN)
/** The flat floor lies higher than the ground, so that the snow of the island stays below the steps. */
const level = (site) => Math.max(...ring(2.6).map((p) => site.ground(...p)))

export const rotundaFloor = (site) => ({ ring: ring(2.8), height: () => level(site) + FLOOR, flat: true })

export function rotunda(ctx, site) {
  const near = !site.far
  const base = level(site)
  const sides = near ? 12 : 5
  RADII.forEach((r, k) => {
    const steps = ring(r)
    skirt(ctx.wood, steps, base + (k ? k * STEP : -0.5), steps, base + (k + 1) * STEP, RISER)
    lid(ctx.wood, steps, base + (k + 1) * STEP, PLANK)
  })
  const spots = ring(COLUMNS)
  for (const [x, z] of spots) {
    const m = (y) => new THREE.Matrix4().makeTranslation(x, base + y, z)
    if (near) {
      ctx.plaster.add(new THREE.LatheGeometry([[0.24, 0], [0.24, 0.1], [0.21, 0.13], [0.21, 0.2], [0.175, 0.24], [0.18, 0.9], [0.145, 2.18], [0.18, 2.22], [0.2, 2.3], [0.2, 2.35]].map(([r, y]) => new THREE.Vector2(r, y)), sides), m(FLOOR), WHITE)
    } else columnAt(ctx.plaster, [x, base + FLOOR, z], base + BEAM, 0.17, WHITE, sides)
    ctx.colliders.push({ x, z, r: 0.24 })
  }

  const [inner, beam, cornice] = [ring(2), ring(2.45), ring(2.72)]
  lid(ctx.plaster, cornice, base + BEAM + 0.2, SHADE, -1)
  skirt(ctx.plaster, beam, base + BEAM, beam, base + BEAM + 0.2, WHITE)
  skirt(ctx.plaster, cornice, base + BEAM + 0.2, cornice, base + EAVES, WHITE)
  if (near) {
    lid(ctx.plaster, beam, base + BEAM, SHADE, -1)
    skirt(ctx.plaster, inner.toReversed(), base + BEAM, inner.toReversed(), base + BEAM + 0.2, SHADE)
  }
  snowCap(ctx, base + EAVES, near)

  for (let i = 0; i < 6; i++) {
    const wall = side(spots, i, base + FLOOR)
    if (Math.abs(wall.n[0] * TO_BRIDGE[0] + wall.n[1] * TO_BRIDGE[1]) > 0.9) continue
    seat(ctx, wall, near)
    const [a, b] = [wall.at(0.3, 0, -0.3), wall.at(wall.length - 0.3, 0, -0.3)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.24 })
  }

  // The lamp below the roof is a guess. The pavilion would not be visible in the evening without it.
  ctx.glow.add(new THREE.SphereGeometry(0.12, near ? 8 : 4, near ? 6 : 3), new THREE.Matrix4().makeTranslation(CENTRE[0], base + BEAM - 0.05, CENTRE[1]), [7, 4.4, 2])
  ctx.field.add(CENTRE[0], base + BEAM - 0.7, CENTRE[1], '#ffc078', 15, 12)
}

/** A thick layer of snow with a soft edge. The roof has six sides, as on the aerial photo, and the snow rounds its corners. */
function snowCap(ctx, y, near) {
  const n = near ? 36 : 12
  // [distance from the middle, height, share of the circle in the shape]
  const rows = near ? [[2.66, 0, 0.25], [2.7, 0.08, 0.35], [2.6, 0.17, 0.5], [2.3, 0.26, 0.65], [1.6, 0.42, 0.85], [0.8, 0.55, 1], [0.03, 0.6, 1]] : [[2.68, 0, 0.3], [2.55, 0.17, 0.5], [0.03, 0.6, 1]]
  const outline = (r, round) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI
    const toSide = Math.cos(Math.PI / 6) / Math.cos((a % (Math.PI / 3)) - Math.PI / 6)
    const reach = r * (toSide * (1 - round) + 0.93 * round)
    return [CENTRE[0] + Math.cos(a + TURN) * reach, CENTRE[1] + Math.sin(a + TURN) * reach]
  })
  for (let k = 1; k < rows.length; k++) skirt(ctx.snow, outline(rows[k - 1][0], rows[k - 1][2]), y + rows[k - 1][1], outline(rows[k][0], rows[k][2]), y + rows[k][1], SNOW)
}

/** White garden bench between two columns, with crossed bars in the back. */
function seat(ctx, wall, near) {
  const [a, b] = [0.38, wall.length - 0.38]
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.box(wall, a, b, 0.4, 0.45, -0.52, -0.08, WHITE, { back: true })
  ctx.plaster.box(wall, a, b, 0.86, 0.93, -0.1, -0.05, WHITE, { back: true })
  if (!near) return
  ctx.plaster.box(wall, a, b, 0.52, 0.57, -0.1, -0.05, WHITE, { back: true })
  for (const s of [a, (a + b) / 2, b]) {
    ctx.plaster.box(wall, s - 0.03, s + 0.03, 0, 0.93, -0.1, -0.04, WHITE, { back: true })
    ctx.plaster.box(wall, s - 0.03, s + 0.03, 0, 0.4, -0.52, -0.46, WHITE, { back: true })
  }
  for (const [s0, s1] of [[a, (a + b) / 2], [(a + b) / 2, b]]) for (const [y0, y1] of [[0.57, 0.86], [0.86, 0.57]]) for (const k of [1, -1]) {
    ctx.plaster.poly([wall.at(s0, y0, -0.075), wall.at(s1, y1, -0.075), wall.at(s1, y1 + 0.05, -0.075), wall.at(s0, y0 + 0.05, -0.075)], out.map((v) => v * k), WHITE)
  }
  snowOn(ctx, wall, a, b, 0.93, -0.11, -0.04, 0.03)
}
