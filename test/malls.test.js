import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import * as hotelTartu from '../src/landmarks/hotelTartu.js'
import * as kaubamaja from '../src/landmarks/kaubamaja.js'
import * as kvartal from '../src/landmarks/kvartal.js'
import { loadCity } from './centre.js'
import { checkLandmark } from './support/landmark.js'

const city = loadCity()
const siteFor = ({ ids }) => {
  const { module, ...site } = city.landmarks.find((l) => l.id === ids[0])
  return site
}

/** A person is 0.3 m wide on each side. */
const blocked = (colliders, x, z) => colliders.some((c) => {
  if (c.ring) return inside(c.ring, x, z) || c.ring.some((p, i) => distanceToSegment(x, z, p, c.ring[(i + 1) % c.ring.length]) < 0.3)
  return c.from ? distanceToSegment(x, z, c.from, c.to) < c.r + 0.3 : Math.hypot(c.x - x, c.z - z) < c.r + 0.3
})

/** Point `along` metres from corner `a` to corner `b`, and `out` metres to the outside of the ring. */
const beside = (ring, a, b, along, out) => {
  const [p, q] = [ring[a], ring[b]]
  const l = Math.hypot(q[0] - p[0], q[1] - p[1])
  const [dx, dz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
  return [p[0] + dx * along + dz * out, p[1] + dz * along - dx * out]
}

test('people walk below the roof of Kaubamaja, between its columns', () => {
  const site = siteFor(kaubamaja)
  const { near } = checkLandmark(kaubamaja, site, { top: 23.3, outside: 4.3, budget: 20000, farBudget: 5200 })
  const { colliders } = near.ctx
  // Below the roof along Küüni street, then out between two columns, and into the wall.
  for (let s = 4; s < 74; s += 1) assert.ok(!blocked(colliders, ...beside(site.ring, 7, 0, s, -3.5)), `open at ${s}`)
  const gaps = Array.from({ length: 74 }, (_, k) => blocked(colliders, ...beside(site.ring, 7, 0, k + 2, -0.75)))
  assert.ok(gaps.filter(Boolean).length >= 9 && gaps.filter((b) => !b).length > 40, 'columns with gaps')
  for (const s of [10, 40, 65]) assert.ok(blocked(colliders, ...beside(site.ring, 7, 0, s, -7)), `wall at ${s}`)
})

test('people walk below the canopy of Kvartal', () => {
  const site = siteFor(kvartal)
  // Two long fronts with many windows and names need more triangles than other landmarks.
  // The canopy reaches 14.5 m from the front, and its rounded end goes 9 m past the corner.
  const { near } = checkLandmark(kvartal, site, { top: 23.3, outside: 17.3, budget: 36000, farBudget: 6600, within: 0.2 })
  const open = (s, d) => !blocked(near.ctx.colliders, ...beside(site.ring, 12, 11, s, -d))
  for (let s = 1; s < 58; s += 1) assert.ok(open(s, 9), `open at ${s}`)
  assert.ok(!open(8, 14), 'a post')
  assert.ok(!open(44, 10.4), 'the metal wall')
  assert.ok(!open(20, -1), 'the front')
})

test('people go up the steps of Hotel Tartu and stand below its canopy', () => {
  const site = siteFor(hotelTartu)
  const { near } = checkLandmark(hotelTartu, site, { top: 14, outside: 13, budget: 20000 })
  // Corner between the wings, and the wall of the cafe wing from there.
  const at = (s, d) => beside([[614.8, 288.5], [594.8, 306.2]], 0, 1, s, -d)
  const heights = Array.from({ length: 20 }, (_, k) => city.terrain.walk(...at(-6, 13 - k * 0.45), 99))
  assert.ok(heights.at(-1) - heights[0] > 0.7, 'the terrace is higher than the yard')
  heights.slice(1).forEach((h, k) => assert.ok(h - heights[k] < 0.35, `step of ${h - heights[k]} at ${k}`))
  for (let d = 13; d > 4.2; d -= 0.4) assert.ok(!blocked(near.ctx.colliders, ...at(-3, d)), `way to the door at ${d}`)
  assert.ok(blocked(near.ctx.colliders, ...at(-3, 2)), 'the entrance hall')
  assert.ok(blocked(near.ctx.colliders, ...at(-4.9, 7.7)), 'a post')
})
