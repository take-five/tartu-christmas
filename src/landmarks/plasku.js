import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { curtain, face, flatRoof, footing, pane, sign } from './parts/building.js'

// Glass office tower with a curved front and a round stair tower at one end.
// The roof is 48.5 m above the ground in the 3D building model.
export const ids = [240610636]
const [ROOF, STAIR, FLOORS] = [48.5, 51.8, 14]
const TOWER = { x: 482.3, z: 183.9, r: 2.15 }
const SIDES = 14
const DARK = rgb('#39434c')
const STEEL = rgb('#8d98a1')

/** Outline of the round tower. The map leaves it out as a notch in the footprint. */
export const stairTower = () => Array.from({ length: SIDES }, (_, k) => {
  const a = (k / SIDES) * Math.PI * 2
  return [TOWER.x + Math.cos(a) * TOWER.r, TOWER.z + Math.sin(a) * TOWER.r]
})

export const keepOut = (site) => [site.ring, stairTower()]

export function build(ctx, site) {
  ctx.colliders.push({ ring: site.ring }, { ring: stairTower() })
  const { far } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  // The walls continue through the notch and end inside the round tower.
  const ring = site.ring.filter(([x, z]) => Math.hypot(x - TOWER.x, z - TOWER.z) > 2.6)
  ring.push([484.2, 184.6], [480.6, 182.6])

  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    face(ctx.plaster, wall, 0, wall.length, low - 0.4, base + 0.25, DARK)
    // The entrance floor is lit, the offices above only where people still work.
    curtain(ctx, wall, { y0: base + 0.25, y1: base + 4.1, floors: 1, spandrel: 0, bay: 1.5, random, lit: 0.85, levels: [0.5, 0.9], run: 6, colour: STEEL, far })
    curtain(ctx, wall, { y0: base + 4.1, y1: base + ROOF - 0.4, floors: FLOORS - 1, spandrel: 0.42, bay: 1.5, random, lit: 0.27, levels: [0.25, 0.8], run: 5, colour: STEEL, far })
  })
  flatRoof(ctx, ring, base + ROOF - 0.4, DARK, { rim: 0.4 })

  // Round tower: narrow glass with a steel ring at every floor.
  const points = stairTower()
  points.forEach((_, i) => {
    const wall = wallOf(points, i)
    pane(ctx, wall, 0, wall.length, low, base + STAIR - 1, 0.3, 0.06)
    if (!far) ctx.metal.box(wall, -0.03, 0.03, low, base + STAIR - 1, 0, 0.06, STEEL)
  })
  const at = (y) => new THREE.Matrix4().makeTranslation(TOWER.x, y, TOWER.z)
  for (let f = 1; f <= FLOORS; f++) ctx.metal.add(new THREE.CylinderGeometry(TOWER.r + 0.07, TOWER.r + 0.07, 0.12, SIDES, 1, true), at(base + (f * (STAIR - 1)) / FLOORS), STEEL)
  ctx.metal.add(new THREE.CylinderGeometry(TOWER.r + 0.25, TOWER.r + 0.1, 0.3, SIDES), at(base + STAIR - 0.85), STEEL)
  ctx.snow.add(new THREE.CylinderGeometry(TOWER.r, TOWER.r, 0.1, SIDES), at(base + STAIR - 0.65), rgb('#c9d2e0'))
  if (!far) for (const [x, z] of points.filter((_, i) => i % 2)) ctx.metal.add(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 5), at(base + STAIR - 0.35).setPosition(x, base + STAIR - 0.35, z), STEEL)

  // Red sign on the roof, on the side of the river.
  const curve = ring.map((_, i) => wallOf(ring, i)).filter((w) => w.n[1] < -0.2)
  const front = curve[Math.floor(curve.length * 0.35)]
  sign(ctx, front, { s: front.length / 2, y: base + ROOF + 0.25, height: 1.3, count: 4, glow: [1.1, 0.03, 0.03], d: -0.6 })
  for (const wall of curve.filter((_, i) => i % 2 === 0)) ctx.field.add(...wall.at(wall.length / 2, base + 2.6, 2.4), '#ffe3bd', 9, 11)
}
