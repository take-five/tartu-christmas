import test from 'node:test'
import assert from 'node:assert/strict'
import { distanceToSegment, inside } from '../../src/geo/polygon.js'
import { raatuse47 } from '../../src/landmarks/index.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const ID = 6586110
/** The lamp stands 4 m in front of the corner. */
const LAMP = [[[683, -298], [685.4, -298], [685.4, -296.9], [683, -296.9]]]
const city = loadTown([0, -1])
const { module, site } = outsideSite(city, ID)
const { near, far } = checkLandmark(module, site, { top: 6.8, within: 0.2, outside: 1.3, rings: LAMP, budget: 12000, farBudget: 2000 })

/** Points of one mesh as [x, height above the survey base, z]. */
const points = (builder) => Array.from({ length: builder.position.length / 3 }, (_, i) => [builder.position[i * 3], builder.position[i * 3 + 1] + 5.89, builder.position[i * 3 + 2]])
/** Distance outwards from the straight wall along Pikk. */
const out = ([x, , z]) => (x - 699.5) * -0.75 + (z + 283.8) * 0.6614

test('Raatuse 47 replaces its generic house', () => {
  assert.equal(module, raatuse47)
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter((h) => h.id === ID), [])
  assert.ok(near.ctx.colliders.some(({ ring }) => ring && inside(ring, 694, -298)), 'a wall stops the player')
})

test('Raatuse 47 adds no mesh to its tile', () => {
  const names = (list) => Object.keys(buildTile(...tileOf(696, -295), true, Object.create(city, { landmarks: { value: list } })).parts).sort()
  assert.deepEqual(names(city.landmarks), names(city.landmarks.filter((l) => l.id !== ID)))
})

test('Raatuse 47 has no holes', () => {
  for (const size of holesIn({ module, site })) assert.ok(size < 0.5, `hole of ${size} m²`)
})

test('the corner of Raatuse 47 is round up to the roof, and the top storey leaves room for a terrace', () => {
  for (const { ctx } of [near, far]) {
    const wall = points(ctx.plaster)
    const top = wall.filter(([x, y]) => y > 12 && x < 690.5)
    // The survey has a sharp corner at (688.3, -296.5). No wall may reach it.
    assert.ok(top.length > 8 && top.every(([x, , z]) => Math.hypot(x - 688.3, z + 296.5) > 0.2))
    assert.ok(!wall.some(([x, y, z]) => y > 10.5 && z < -299 && distanceToSegment(x, z, [688.9, -299.4], [698.9, -303.9]) < 0.6), 'the terrace is open')
  }
})

test('the brick ground floor of Raatuse 47 stands back below the round corner', () => {
  const low = points(near.ctx.plaster).filter(([x, y, z]) => y < 2 && x < 694 && z > -299)
  assert.ok(low.length && low.every((p) => out(p) < -1.3))
})

test('people can walk through the car port of Raatuse 47', () => {
  const hit = (x, z) => near.ctx.colliders.some((c) => (c.ring ? inside(c.ring, x, z) : (c.from ? distanceToSegment(x, z, c.from, c.to) : Math.hypot(c.x - x, c.z - z)) < c.r + 0.3))
  assert.ok(!hit(703.5, -290.5))
  assert.ok(hit(699, -289))
})

test('the street file of Raatuse has all its lamps, and the town adds none there', () => {
  const street = city.streets.find(({ name }) => name === 'Raatuse')
  const [{ ring }] = street.lampsKnown
  const ofTown = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.lamps.values()].flat())
  assert.ok(ofTown.length > 0)
  assert.deepEqual(ofTown.filter(({ x, z }) => inside(ring, x, z)), [])
  assert.deepEqual(city.lamps.filter(({ x, z }) => inside(ring, x, z)).map(({ kind }) => kind), street.lamps.map(({ kind }) => kind))
})

test('the player can walk along both pavements of Raatuse', () => {
  for (const line of [[[691, -302.5], [797, -353.2]], [[688, -314], [797, -365]]]) {
    const w = walkerIn(city)(...line[0])
    assert.equal(go(w, ...line[1], 120), true, `stopped at ${w.x}, ${w.z}`)
  }
})
