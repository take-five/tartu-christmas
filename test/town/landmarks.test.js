import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import * as georgiChurch from '../../src/landmarks/georgiChurch.js'
import * as paulusChurch from '../../src/landmarks/paulusChurch.js'
import * as peetriChurch from '../../src/landmarks/peetriChurch.js'
import * as railwayStation from '../../src/landmarks/railwayStation.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { checkLandmark } from '../support/landmark.js'
import { loadTown } from './town.js'

const city = loadTown([0, -2], [-1, 1], [-2, 0], [-1, 0], [-2, 1])
const siteFor = ({ ids }) => {
  const { module, ...site } = city.landmarks.find((l) => l.id === ids[0])
  return site
}
const middle = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)

/** `top` is the real height of the highest point in scene metres. */
const CASES = [
  { name: 'Peetri kirik', landmark: peetriChurch, top: 67.5, outside: 45, budget: 30000 },
  { name: 'Pauluse kirik', landmark: paulusChurch, top: 66.2, outside: 3, budget: 30000 },
  { name: 'Püha Georgi kirik', landmark: georgiChurch, top: 15.2, outside: 20, budget: 25000 },
  { name: 'the railway station', landmark: railwayStation, top: 37.7, outside: 7, budget: 40000, rings: railwayStation.keepOut() },
]

for (const { name, landmark, ...rules } of CASES) {
  test(`${name} replaces its generic house in the near and far view`, () => {
    const site = siteFor(landmark)
    const { near } = checkLandmark(landmark, site, rules)
    const [x, z] = middle(site.ring)
    assert.ok(near.ctx.colliders.some(({ ring }) => ring && inside(ring, x, z)), 'a wall stops the player')
    const generic = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat()).filter((h) => inside(h.ring, x, z) || landmark.ids.includes(h.id))
    assert.deepEqual(generic, [])
    for (const detail of [true, false]) {
      const { parts } = buildTile(...tileOf(x, z), detail, city)
      const highest = Math.max(...Object.values(parts).map(({ arrays: { position } }) => position.reduce((m, v, i) => (i % 3 === 1 ? Math.max(m, v) : m), -Infinity)))
      assert.ok(Math.abs(highest - rules.top) < 1.5, `${detail ? 'near' : 'far'} tile is ${highest} high`)
    }
  })
}

test('the fence of Peetri kirik stops people and its gates are open', () => {
  const { near } = checkLandmark(peetriChurch, siteFor(peetriChurch), CASES[0])
  const blocked = (x, z) => near.ctx.colliders.some((c) => c.from && distanceToSegment(x, z, c.from, c.to) < c.r + 0.3)
  assert.ok(blocked(335, -1084.5) && blocked(375, -1135))
  for (const gate of [[327.2, -1089.6], [359.6, -1108.5], [391.4, -1163.6]]) assert.ok(!blocked(...gate), String(gate))
})

test('people walk on the platforms and up to the porch of the railway station', () => {
  const { terrain } = city
  /** Distance from the middle of the building towards the tracks. */
  const at = (d) => [-922 - 0.766 * d, 706 + 0.643 * d]
  // The walker climbs at most 0.5 m within half a metre.
  for (const [name, d, track] of [['by the building', 9, 12.3], ['between the tracks', 23, 18]]) {
    const step = terrain.walk(...at(d), 60) - terrain.ground(...at(track))
    assert.ok(step > 0.3 && step < 0.5, `${name}: ${step}`)
  }
  let y = terrain.walk(...at(-17), 60)
  for (let d = -17; d < -9; d += 0.25) {
    const next = terrain.walk(...at(d), y)
    assert.ok(Math.abs(next - y) < 0.25, `step of ${next - y} at ${d}`)
    y = next
  }
  assert.ok(Math.abs(y - 24.7) < 0.01, `floor at ${y}`)
})

test('the gate of Püha Georgi kirik is open and its fence stops people', () => {
  const { near } = checkLandmark(georgiChurch, siteFor(georgiChurch), CASES.find((c) => c.landmark === georgiChurch))
  /** Place on the fence, in metres from its south end. */
  const at = (s) => [262.56 + 0.1283 * s, -763.78 - 0.9917 * s]
  const blocked = (s) => near.ctx.colliders.some((c) => c.from && distanceToSegment(...at(s), c.from, c.to) < c.r + 0.3)
  assert.ok(!blocked(2.5))
  for (const s of [8, 20, 40]) assert.ok(blocked(s), `at ${s}`)
})
