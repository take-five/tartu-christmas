import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../src/geo/polygon.js'
import { createContext } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'

const city = loadCity()
const site = city.landmarks.find((l) => l.id === 30230146)
function build(far) {
  const ctx = createContext()
  site.module.build(ctx, { ...site, far })
  return ctx
}
const points = ({ position }) => Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3))
const triangles = (ctx) => Object.values(ctx.builders).reduce((n, b) => n + b.index.length / 3, 0)

test('the café has a roof over each of its three parts, and the middle one is the highest', () => {
  const roof = points(build(false).roof)
  const top = (x, z) => Math.max(...roof.filter((p) => Math.hypot(p[0] - x, p[2] - z) < 2.4).map((p) => p[1]))
  const [north, middle, south] = [top(153.6, -83.2), top(157, -77.2), top(157.8, -72.2)]
  assert.ok(middle > south && south > north, `${north}, ${middle}, ${south}`)
  // The street is at -3.9 m.
  assert.ok(north > 0.3 && middle < 3.8)
})

test('the café stops a walker, and its walls reach the ground on the side of the river', () => {
  const ctx = build(false)
  assert.ok(ctx.colliders.some((c) => c.ring && inside(c.ring, 156, -77)))
  const low = points(ctx.plaster).filter((p) => Math.hypot(p[0] - 156.9, p[2] + 86.1) < 1).map((p) => p[1])
  assert.ok(Math.min(...low) < city.terrain.ground(157.5, -86.5))
})

test('near and far have the same lights and colliders, and far is cheap', () => {
  const [near, far] = [build(false), build(true)]
  assert.deepEqual([near.field.lights, near.colliders], [far.field.lights, far.colliders])
  assert.ok([near, far].every((ctx) => Object.values(ctx.builders).every((b) => [...b.position, ...b.normal].every(Number.isFinite))))
  assert.ok(triangles(near) < 9000 && triangles(far) < 1200, `${triangles(near)} near and ${triangles(far)} far`)
})
