import { modelOf } from '../src/statues/model.js'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import { area, inside, offset } from '../src/geo/polygon.js'
import { Bulbs } from '../src/light/Bulbs.js'
import { LightField } from '../src/light/LightField.js'

const data = JSON.parse(readFileSync(new URL('./fixtures/hill.json', import.meta.url)))

/** Footprint and ground heights of one landmark, cut from the map and the terrain model. */
export function siteOf(id, far = false) {
  const { ring, height, ground: g } = data[id]
  const rows = g.h.length / g.nx
  const ground = (x, z) => {
    const i = Math.min(Math.max((x - g.x0) / g.step, 0), g.nx - 1.001)
    const j = Math.min(Math.max((z - g.z0) / g.step, 0), rows - 1.001)
    const [a, b] = [Math.floor(i), Math.floor(j)]
    const h = (c, r) => g.h[r * g.nx + c]
    const [u, v] = [i - a, j - b]
    return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v
  }
  return { id, ring, height, ground, far }
}

export function buildSite(landmark, id, far = false, extra = []) {
  const names = ['plaster', 'roof', 'snow', 'wood', 'paint', 'metal', 'fabric', 'glow', 'pane', ...extra]
  const builders = Object.fromEntries(names.map((n) => [n, new MeshBuilder()]))
  builders.window = new MeshBuilder({ windows: true })
  const ctx = { ...builders, builders, field: new LightField(), bulbs: new Bulbs(), colliders: [], figures: [], modelOf }
  landmark.build(ctx, siteOf(id, far))
  const points = Object.values(builders).flatMap(({ position: p }) => Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]))
  const triangles = Object.values(builders).reduce((n, b) => n + b.index.length / 3, 0)
  return { ctx, builders, points, triangles, lights: ctx.field.lights, bulbs: ctx.bulbs, colliders: ctx.colliders }
}

/** Convex hull with the same winding as the footprints. */
function hull(points) {
  const sorted = points.toSorted((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list) => list.reduce((out, p) => {
    while (out.length > 1) {
      const [a, b] = out.slice(-2)
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break
      out.pop()
    }
    return [...out, p]
  }, []).slice(0, -1)
  return [...half(sorted), ...half(sorted.toReversed())]
}

/**
 * Checks that hold for every landmark. `tolerance` is the distance outside the convex hull
 * of the footprint. `height` is [low, high] above the highest ground at the footprint.
 */
export function checkLandmark(landmark, id, { tolerance, height, near, far }) {
  const site = siteOf(id)
  const base = Math.max(...site.ring.map(([x, z]) => site.ground(x, z)))
  // A point or a line has no area. The tolerance is then the distance from its first point.
  const zone = Math.abs(area(site.ring)) > 5 ? offset(hull(site.ring), tolerance) : null
  const [full, simple] = [buildSite(landmark, id), buildSite(landmark, id, true)]
  for (const { builders, points, lights, bulbs } of [full, simple]) {
    const numbers = [...Object.values(builders).flatMap((b) => [b.position, b.normal, b.uv, b.color, b.win]), bulbs.position, bulbs.color]
    for (const list of numbers) assert.ok(list.every(Number.isFinite), 'all numbers are finite')
    assert.ok(lights.every((l) => [l.x, l.y, l.z, ...l.c, l.radius].every(Number.isFinite)), 'lights are finite')
    const outside = points.filter(([x, , z]) => (zone ? !inside(zone, x, z) : Math.hypot(x - site.ring[0][0], z - site.ring[0][1]) > tolerance))
    assert.equal(outside.length, 0, `outside the footprint: ${outside[0]}`)
    const top = points.reduce((m, p) => Math.max(m, p[1]), -Infinity) - base
    assert.ok(top >= height[0] && top <= height[1], `top is ${top.toFixed(2)} m`)
  }
  assert.ok(full.triangles <= near, `near has ${full.triangles} triangles`)
  assert.ok(simple.triangles <= far, `far has ${simple.triangles} triangles`)
  assert.deepEqual(simple.lights, full.lights)
  assert.deepEqual(simple.bulbs, full.bulbs)
  const panes = ({ builders: { window: { win } } }) => new Set(Array.from({ length: win.length / 4 }, (_, i) => `${win[i * 4 + 2]} ${win[i * 4 + 3]}`))
  assert.ok(panes(simple).isSubsetOf(panes(full)), 'a window has the same light at both levels')
  return { full, simple, site, base }
}

/** True when a person at x, z does not touch a wall. A collider without y0 and y1 reaches all heights. */
export const free = (colliders, x, z, y = 0, radius = 0.35) => colliders.every((c) => {
  if (y >= (c.y1 ?? Infinity) || y < (c.y0 ?? -Infinity)) return true
  if (!c.ring) return Math.hypot(x - c.x, z - c.z) > c.r + radius
  return !inside(offset(c.ring, radius), x, z)
})
