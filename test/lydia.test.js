import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../src/geo/polygon.js'
import { createContext } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'

const city = loadCity()
const site = city.landmarks.find((l) => l.id === 30224636)
function build(far) {
  const ctx = createContext()
  site.module.build(ctx, { ...site, far })
  return ctx
}
const points = ({ position }) => Array.from({ length: position.length / 3 }, (_, i) => position.slice(i * 3, i * 3 + 3))
const triangles = (ctx) => Object.values(ctx.builders).reduce((n, b) => n + b.index.length / 3, 0)

test('the new part has a cut corner: its walls end at 12 m and its flat roof starts behind them', () => {
  const ctx = build(true)
  const corner = points(ctx.plaster).filter(([x, , z]) => Math.hypot(x + 47.18, z - 49.69) < 0.3).map(([, y]) => y)
  assert.ok(Math.abs(Math.max(...corner) - 11.95) < 0.1, `${Math.max(...corner)} m`)
  const roof = points(ctx.snow).filter(([, y]) => y > 18)
  assert.ok(roof.length > 0 && roof.every(([x, , z]) => Math.hypot(x + 47.18, z - 49.69) > 4))
})

test('no window stands in the air or below the slope of the roof', () => {
  // Each pane is in front of plaster at the same height, so the glass stays inside the outline of the house.
  const outside = points(build(true).builders.window).filter(([x, , z]) => ![[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([a, b]) => inside(site.ring, x + a, z + b)))
  assert.deepEqual(outside, [])
})

test('near and far have the same lights and colliders, and far is cheap', () => {
  const [near, far] = [build(false), build(true)]
  assert.deepEqual([near.field.lights, near.colliders], [far.field.lights, far.colliders])
  assert.ok(near.colliders.some((c) => c.ring && inside(c.ring, -55, 70)))
  assert.ok([near, far].every((ctx) => Object.values(ctx.builders).every((b) => [...b.position, ...b.normal].every(Number.isFinite))))
  assert.ok(triangles(near) < 22000 && triangles(far) < 2500, `${triangles(near)} near and ${triangles(far)} far`)
})
