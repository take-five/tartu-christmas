import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { columnAt, face, flat, footing, pane } from './parts/building.js'

// Tigutorn, the "snail tower": a white spiral with scattered windows. It is
// far from the old town, so only its shape and its lit windows matter.
export const ids = [240612087]
const [OPEN, RIM_LOW, RIM_HIGH, DRUM, CROWN, TOP] = [6, 62.8, 71.8, 77.4, 84, 89.9]
const FLOOR = 3.05
const CENTRE = [779, 399.5]
const WHITE = rgb('#e2dfd8')
const STEEL = rgb('#aeb2b4')

export const keepOut = (site) => [site.ring]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring })
  const { far, ring } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  // The roof climbs along the spiral, from its outer end to its inner end.
  const start = ring.reduce((best, p, i) => (p[1] < ring[best][1] ? i : best), 0)
  const rim = (i) => base + RIM_LOW + ((RIM_HIGH - RIM_LOW) * ((i - start + ring.length) % ring.length)) / ring.length

  ring.forEach((p, i) => {
    const wall = wallOf(ring, i)
    const [L, next] = [wall.length, (i + 1) % ring.length]
    const [a, b] = [rim(i), next === start ? base + RIM_HIGH : rim(next)]
    ctx.plaster.poly([wall.at(0, base + OPEN), wall.at(L, base + OPEN), wall.at(L, b), wall.at(0, a)], [wall.n[0], 0, wall.n[1]], WHITE)
    const c = [CENTRE[0], CENTRE[1]]
    ctx.snow.poly([[p[0], a, p[1]], [ring[next][0], b, ring[next][1]], [c[0], b, c[1]], [c[0], a, c[1]]], [0, 1, 0], SNOW)
    if (i % 3 === 0) columnAt(ctx.plaster, [p[0] + (c[0] - p[0]) * 0.08, low - 0.4, p[1] + (c[1] - p[1]) * 0.08], base + OPEN, 0.45, WHITE, far ? 5 : 8)
    if (i % 5 === 0) ctx.field.add(...wall.at(L / 2, base + 3, 3), '#ffe3bd', 26, 18)
    if (L < 0.9) return
    for (let y = base + OPEN + 0.9; y < Math.min(a, b) - 2.6; y += FLOOR) {
      const level = random() < 0.3 ? random.range(0.35, 0.85) : 0.012
      const kind = random()
      if (kind < 0.25) porthole(ctx, wall, L / 2, y + 0.9, 0.45, random(), level)
      else {
        const [w, h] = kind < 0.6 ? [Math.min(L * 0.8, 1.7), 1.7] : kind < 0.8 ? [0.8, 0.9] : [0.4, 1.7]
        pane(ctx, wall, L / 2 - w / 2, L / 2 + w / 2, y, y + h, random(), level, 0.03)
      }
    }
  })
  // Where the spiral closes, its high end stands above its low start.
  const [end, inner] = [ring[start], CENTRE]
  const length = Math.hypot(end[0] - inner[0], end[1] - inner[1])
  const facing = [(end[1] - inner[1]) / -length, 0, (end[0] - inner[0]) / length]
  ctx.plaster.poly([[...inner], [...end]].flatMap(([x, z], k) => [RIM_LOW, RIM_HIGH].map((y) => [x, base + (k ? RIM_LOW + RIM_HIGH - y : y), z])), facing, WHITE)
  flat(ctx.plaster, ring, base + OPEN, WHITE)
  // Glass hall behind the columns.
  const core = ring.map(([x, z]) => [CENTRE[0] + (x - CENTRE[0]) * 0.6, CENTRE[1] + (z - CENTRE[1]) * 0.6])
  core.forEach((_, i) => {
    const wall = wallOf(core, i)
    face(ctx.plaster, wall, 0, wall.length, low - 0.4, base + 0.3, STEEL)
    pane(ctx, wall, 0, wall.length, base + 0.3, base + OPEN, 0.02, 0.5)
  })

  const drum = (r, y0, y1, sides) => {
    const at = new THREE.Matrix4().makeTranslation(CENTRE[0], base + (y0 + y1) / 2, CENTRE[1])
    ctx.plaster.add(new THREE.CylinderGeometry(r, r, y1 - y0, sides), at, WHITE)
    ctx.snow.add(new THREE.CylinderGeometry(r - 0.2, r - 0.2, 0.2, sides), at.clone().setPosition(CENTRE[0], base + y1 + 0.05, CENTRE[1]), SNOW)
  }
  drum(6, RIM_LOW, DRUM, far ? 14 : 32)
  drum(4, DRUM, CROWN, far ? 12 : 26)
  columnAt(ctx.metal, [CENTRE[0], base + CROWN, CENTRE[1]], base + TOP, 0.12, STEEL, 5)
  // Red obstacle light on the mast.
  ctx.glow.add(new THREE.OctahedronGeometry(0.3), new THREE.Matrix4().makeTranslation(CENTRE[0], base + TOP - 0.3, CENTRE[1]), [2.4, 0.1, 0.08])
}

function porthole(ctx, wall, s, y, r, seed, level) {
  const points = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])
  ctx.window.poly(points.map(([a, b]) => wall.at(s + a * r, y + b * r, 0.03)), [wall.n[0], 0, wall.n[1]], [1, 1, 1], points.map(([a, b]) => [0.5 - a / 2, 0.5 + b / 2]), [r * 2, r * 2, seed, level])
}
