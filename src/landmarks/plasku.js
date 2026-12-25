import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { wallOf } from '../city/facade.js'
import { rng } from '../random.js'
import { asFigure } from '../rooms/front.js'
import { roomsOf } from '../rooms/list.js'
import { curtain, EVENING, face, flatRoof, footing, pane } from './parts/building.js'

// Glass office tower with a curved front and a round stair tower at one end.
// The roof is 48.5 m above the ground in the 3D building model.
export const ids = [240610636]
const [ROOF, STAIR, FLOORS] = [48.5, 51.8, 14]
const TOWER = { x: 482.3, z: 183.9, r: 2.15 }
const SIDES = 14
/** The top of the entrance floor. The hall of the mall Tasku goes through it, below the terrace of the low house around the tower. */
const FIRST = 4.2
const DARK = rgb('#39434c')
const STEEL = rgb('#8d98a1')
const BLACK = rgb('#1b2026')
const DEEP = [0.025, 0.055, 0.13]
/** Office floors where people still work, counted from the first floor above the entrance. */
const LATE = [2, 6, 10]

/** Outline of the round tower. The map leaves it out as a notch in the footprint. */
export const stairTower = () => Array.from({ length: SIDES }, (_, k) => {
  const a = (k / SIDES) * Math.PI * 2
  return [TOWER.x + Math.cos(a) * TOWER.r, TOWER.z + Math.sin(a) * TOWER.r]
})

export const keepOut = (site) => [site.ring, stairTower()]

export function build(ctx, site) {
  // Tasku has the obstacle of the houses of the mall for the player.
  ctx.colliders.push({ ring: site.ring, hollow: [] }, { ring: stairTower(), hollow: [] })
  const { far } = site
  const random = rng(ids[0])
  const { base, low } = footing(site)
  /** Walls that the page leaves out while it draws the hall. */
  const inHall = (wall, draw) => asFigure(ctx, roomsOf(ids[0])[0], wall.at(wall.length / 2, base), draw)
  // The walls continue through the notch and end inside the round tower.
  const ring = site.ring.filter(([x, z]) => Math.hypot(x - TOWER.x, z - TOWER.z) > 2.6)
  ring.push([484.2, 184.6], [480.6, 182.6])

  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    inHall(wall, () => {
      face(ctx.plaster, wall, 0, wall.length, low - 0.4, base + 0.25, DARK)
      // The entrance floor is lit, the offices above only where people still work.
      curtain(ctx, wall, { y0: base + 0.25, y1: base + FIRST, floors: 1, spandrel: 0, bay: 1.5, random, lit: 0.85, levels: [0.5, 0.9], run: 6, colour: STEEL, far })
    })
    const floor = (ROOF - 0.4 - FIRST) / (FLOORS - 1)
    for (let f = 0; f < FLOORS - 1; f++) {
      const late = LATE.includes(f)
      const y = base + FIRST + f * floor
      curtain(ctx, wall, { y0: y, y1: y + floor, floors: 1, spandrel: late ? 0.3 : 0.9, sky: i % 3 ? EVENING : DEEP, bay: 1.5, random, lit: late ? 0.7 : 0.12, levels: late ? [0.7, 1] : [0.25, 0.6], run: 8, shelves: false, colour: STEEL, far: true })
      if (!far) ctx.metal.box(wall, 0, wall.length, y - 0.05, y + 0.05, 0, 0.07, STEEL)
    }
    // One bar runs over all floors, which saves half of the triangles of the tower.
    const bays = Math.max(1, Math.round(wall.length / 1.5))
    if (!far) for (let k = 0; k <= bays; k++) ctx.metal.box(wall, (k * wall.length) / bays - 0.03, (k * wall.length) / bays + 0.03, base + FIRST, base + ROOF - 0.4, 0, 0.08, STEEL)
  })
  flatRoof(ctx, ring, base + ROOF - 0.4, DARK, { rim: 0.4 })

  // Round tower: narrow glass with a steel ring at every floor.
  const points = stairTower()
  points.forEach((_, i) => {
    const wall = wallOf(points, i)
    const part = (y0, y1) => {
      pane(ctx, wall, 0, wall.length, y0, y1, 0.3, 0.06)
      if (!far) ctx.metal.box(wall, -0.03, 0.03, y0, y1, 0, 0.06, STEEL)
    }
    inHall(wall, () => part(low, base + FIRST))
    part(base + FIRST, base + STAIR - 1)
  })
  const at = (y) => new THREE.Matrix4().makeTranslation(TOWER.x, y, TOWER.z)
  // The first ring would be below the terrace.
  for (let f = 2; f <= FLOORS; f++) ctx.metal.add(new THREE.CylinderGeometry(TOWER.r + 0.07, TOWER.r + 0.07, 0.12, SIDES, 1, true), at(base + (f * (STAIR - 1)) / FLOORS), STEEL)
  ctx.metal.add(new THREE.CylinderGeometry(TOWER.r + 0.25, TOWER.r + 0.1, 0.3, SIDES), at(base + STAIR - 0.85), STEEL)
  ctx.snow.add(new THREE.CylinderGeometry(TOWER.r, TOWER.r, 0.1, SIDES), at(base + STAIR - 0.65), rgb('#c9d2e0'))
  if (!far) for (const [x, z] of points.filter((_, i) => i % 2)) ctx.metal.add(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 5), at(base + STAIR - 0.35).setPosition(x, base + STAIR - 0.35, z), STEEL)

  slab()

  const curve = ring.map((_, i) => wallOf(ring, i)).filter((w) => w.n[1] < -0.2)
  for (const wall of curve.filter((_, i) => i % 2 === 0)) ctx.field.add(...wall.at(wall.length / 2, base + 2.6, 2.4), '#ffe3bd', 9, 11)

  /** The flat back of the tower is a dark slab. It is a little higher than the glass and shows at the east end. */
  function slab() {
    const [a, b] = [site.ring.at(-1), site.ring[0]]
    const back = wallOf([a, b], 0)
    const [s0, s1] = back.at(0, 0)[0] === a[0] ? [-0.8, 8] : [back.length - 8, back.length + 0.8]
    const part = (y0, y1) => ctx.plaster.box(back, s0, s1, y0, y1, -4.4, 0.25, BLACK, { back: true })
    inHall(back, () => part(low - 0.4, base + FIRST))
    part(base + FIRST, base + ROOF + 1.2)
    ctx.snow.box(back, s0, s1, base + ROOF + 1.2, base + ROOF + 1.3, -4.4, 0.25, SNOW)
  }
}
