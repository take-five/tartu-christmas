import test from 'node:test'
import assert from 'node:assert/strict'
import * as playground from '../src/landmarks/uueturuPlayground.js'
import * as steps from '../src/landmarks/uueturuSteps.js'
import { SITES } from '../src/landmarks/sites.js'
import { inside } from '../src/geo/polygon.js'
import { PAVING_NAMES } from '../src/city/streets/kinds.js'
import { pavingOf, sweptOf } from '../src/city/streets/paving.js'
import { createContext } from '../src/tiles/buildTile.js'
import { loadCity } from './centre.js'

const { ground } = loadCity().terrain
/** The ground inside the white fence. */
const FENCED = [[208.6, 302.4], [208, 308], [210.4, 311.8], [214, 316.6], [217, 318.6], [222.4, 317.8], [228, 313.4], [229.4, 309.4], [227, 304.6], [223.6, 301.4], [217.2, 300.2], [211.6, 300.8]]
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

test('snow lies on the soft ground of the playground, and children wear it off only in small places', () => {
  const { streets } = loadCity()
  const park = streets.find(({ name }) => name === 'Uueturu')
  const worn = sweptOf([park])
  const bareAt = ([x, z]) => worn.some(({ a, b, w0 }) => toLine([x, z], a, b) < w0)
  const kinds = new Set(pavingOf([park]).map(({ kind }) => PAVING_NAMES[kind]))
  assert.ok(kinds.has('greenRubber') && kinds.has('blueRubber'))
  const inFence = []
  for (let x = 208.5; x < 229; x += 0.4) for (let z = 301; z < 319; z += 0.4) if (inside(FENCED, x, z)) inFence.push([x, z])
  const share = inFence.filter(bareAt).length / inFence.length
  assert.ok(share > 0.08 && share < 0.3, `${(share * 100).toFixed(0)} % of the ground is worn`)
  // A floor of its own would show a border against the snow of the park.
  const { position, normal } = build(playground).builders.plaster ?? { position: [], normal: [] }
  for (let i = 0; i < position.length; i += 3) assert.ok(normal[i + 1] < 0.9 || position[i + 1] - ground(position[i], position[i + 2]) > 0.1, 'a flat floor lies on the snow')
})

test('snow lies on the high flat parts of the playground, near and far', () => {
  for (const far of [false, true]) {
    const { position, normal } = build(playground, far).builders.snow
    const snowAt = ([x, z], low, high) => {
      for (let i = 0; i < position.length; i += 3) {
        const up = position[i + 1] - ground(x, z)
        if (normal[i + 1] > 0.3 && up > low && up < high && Math.hypot(position[i] - x, position[i + 2] - z) < 1.6) return true
      }
      return false
    }
    for (const [name, at, low, high] of [['the roof of the tower', [218.3, 316.2], 3, 4], ['the high platform', [223.7, 313.2], 1.7, 2.2], ['the hill', [216.1, 308.1], 0.5, 1.2], ['a round roof', [223.2, 307.4], 2.4, 3.3], ['a bench', [208.5, 309.4], 0.4, 0.6], ['the fence', [207.1, 306], 0.4, 1.2], ['the swings', [209.8, 302.8], 2.4, 3]]) {
      assert.ok(snowAt(at, low, high), `${name} has no snow, far is ${far}`)
    }
  }
})
