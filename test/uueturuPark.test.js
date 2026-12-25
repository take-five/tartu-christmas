import test from 'node:test'
import assert from 'node:assert/strict'
import * as playground from '../src/landmarks/uueturuPlayground.js'
import * as steps from '../src/landmarks/uueturuSteps.js'
import { SITES } from '../src/landmarks/sites.js'
import { inside } from '../src/geo/polygon.js'
import { createContext } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'

const { ground } = loadCity().terrain
const build = (landmark, far = false) => {
  const ctx = createContext()
  landmark.build(ctx, { id: landmark.ids[0], ring: SITES[landmark.ids[0]], ground, far })
  return ctx
}
const triangles = (ctx) => Object.values(ctx.builders).reduce((n, b) => n + b.index.length / 3, 0)
const toLine = ([x, z], [a, b], [c, d]) => {
  const t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)))
  return Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t)
}
const open = ({ colliders }, p) => colliders.every((c) => (c.ring ? !inside(c.ring, ...p) && c.ring.every((q, i) => toLine(p, q, c.ring[(i + 1) % c.ring.length]) > 0.35) : c.from ? toLine(p, c.from, c.to) > c.r + 0.35 : Math.hypot(p[0] - c.x, p[1] - c.z) > c.r + 0.35))
const walk = (ctx, line) => line.slice(1).forEach(([x, z], k) => {
  const [a, b] = line[k]
  for (let i = 0; i <= 20; i++) {
    const p = [a + ((x - a) * i) / 20, b + ((z - b) * i) / 20]
    assert.ok(open(ctx, p), `the way is blocked at ${p.map((v) => v.toFixed(1))}`)
  }
})

test('both parts of Uueturu park stay in their outline and are cheap far away', () => {
  for (const [landmark, near, far, high] of [[playground, 12000, 2600, 7.2], [steps, 6000, 1500, 5.5]]) {
    const [full, simple] = [build(landmark), build(landmark, true)]
    assert.ok(triangles(full) < near && triangles(simple) < far, `${triangles(full)} near and ${triangles(simple)} far`)
    assert.deepEqual(simple.field.lights, full.field.lights)
    for (const { position } of Object.values(full.builders)) for (let i = 0; i < position.length; i += 3) {
      const [x, y, z] = position.slice(i, i + 3)
      assert.ok(inside(SITES[landmark.ids[0]], x, z), `outside at ${x.toFixed(1)}, ${z.toFixed(1)}`)
      assert.ok(y - ground(x, z) < high, `${(y - ground(x, z)).toFixed(1)} m high`)
    }
  }
})

test('the player walks through the playground on the blue way and between the swings and the hill', () => {
  const ctx = build(playground)
  walk(ctx, [[212.6, 318.4], [213.6, 316.7], [215.2, 314.2], [217.2, 311.4], [219.4, 309.9], [220.8, 307], [223.2, 304], [226.6, 302.4]])
  walk(ctx, [[213.6, 316.7], [214.6, 313.4], [213.8, 310.6], [213.9, 307], [213.7, 304.3], [214.2, 302.2], [217.4, 303.2]])
})

test('the swings, the carousel, the tower and the fence stop the player', () => {
  const ctx = build(playground)
  for (const p of [[215.2, 304.3], [218.3, 316.2], [224, 313], [216.1, 308.1], [207, 306], [220, 319.3]]) assert.ok(!open(ctx, p), `nothing at ${p}`)
})

test('the player goes up the steps and the ramp, and the wall stops them beside it', () => {
  const ctx = build(steps)
  walk(ctx, [[212.3, 267.8], [208.9, 270.5]])
  walk(ctx, [[210.5, 267.2], [207.8, 269.4]])
  assert.ok(!open(ctx, [206.6, 265.5]) && !open(ctx, [214, 274.5]))
})
