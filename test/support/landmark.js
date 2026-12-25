import assert from 'node:assert/strict'
import { MeshBuilder } from '../../src/geo/MeshBuilder.js'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { Bulbs } from '../../src/light/Bulbs.js'
import { SITES } from '../../src/landmarks/sites.js'
import { LightField } from '../../src/light/LightField.js'
import { createContext } from '../../src/tiles/buildTile.js'
import { holesOf, worst } from './holes.js'


export const siteOf = (id, options = {}) => ({ id, ring: SITES[id], ground: () => 0, water: -5, ...options })

export function buildLandmark(landmark, site) {
  const names = ['plaster', 'roof', 'snow', 'wood', 'paint', 'metal', 'fabric', 'glow', 'pane', 'brick', 'printed']
  const builders = Object.fromEntries(names.map((n) => [n, new MeshBuilder()]))
  builders.window = new MeshBuilder({ windows: true })
  const ctx = { ...builders, builders, field: new LightField(), bulbs: new Bulbs(), colliders: [], trees: [] }
  landmark.build(ctx, site)
  const all = Object.values(builders)
  const position = all.flatMap((b) => b.position)
  const heights = position.filter((_, i) => i % 3 === 1)
  return {
    ctx, position,
    triangles: all.reduce((sum, b) => sum + b.index.length / 3, 0),
    top: heights.reduce((a, b) => Math.max(a, b), -Infinity),
    numbers: [...all.flatMap((b) => [...b.position, ...b.normal, ...b.uv, ...b.color, ...b.win]), ...ctx.bulbs.position, ...ctx.bulbs.color, ...ctx.field.lights.flatMap((l) => [l.x, l.y, l.z, ...l.c, l.radius]), ...ctx.colliders.flatMap((c) => c.ring?.flat() ?? (c.from ? [...c.from, ...c.to, c.r] : [c.x, c.z, c.r]))],
  }
}

/** The rules that every landmark follows. `top` is the height above the ground in the source data. */
export function checkLandmark(landmark, site, { top, within = 1, outside = 1, budget = 40000, farBudget = 5000, rings = [] }) {
  const near = buildLandmark(landmark, site)
  const far = buildLandmark(landmark, { ...site, far: true })
  assert.ok(near.numbers.every(Number.isFinite) && far.numbers.every(Number.isFinite), 'finite numbers')
  assert.ok(near.triangles <= budget, `near ${near.triangles}`)
  assert.ok(far.triangles <= farBudget && far.triangles < near.triangles, `far ${far.triangles}`)
  assert.ok(Math.abs(near.top - top) <= within, `top ${near.top}`)
  assert.deepEqual(far.ctx.field.lights, near.ctx.field.lights)
  assert.deepEqual(far.ctx.bulbs, near.ctx.bulbs)
  assert.deepEqual(far.ctx.colliders, near.ctx.colliders)
  const lit = ({ ctx }) => ctx.window.win.filter((_, i) => i % 16 === 3)
  assert.deepEqual(lit(far), lit(near), 'the same windows are lit')
  const allowed = [site.ring, ...rings]
  let worst = 0
  for (let i = 0; i < near.position.length; i += 3) {
    const [x, z] = [near.position[i], near.position[i + 2]]
    if (allowed.some((ring) => inside(ring, x, z))) continue
    worst = Math.max(worst, Math.min(...allowed.map((ring) => Math.min(...ring.map((p, k) => distanceToSegment(x, z, p, ring[(k + 1) % ring.length]))))))
  }
  assert.ok(worst <= outside, `outside by ${worst}`)
  return { near, far }
}

/** The largest hole in m² of a landmark, near and far. */
export const holesIn = ({ module, site }) => [false, true].map((far) => {
  const ctx = createContext()
  module.build(ctx, { ...site, far })
  return worst(holesOf(ctx.builders, { ground: site.ground }))
})
