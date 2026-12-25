import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { greyHouse } from '../../src/landmarks/index.js'
import { DOOR, FRONT, RING, RIIA, strips } from '../../src/landmarks/greyHouse/plan.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([-1, 0], [-1, 1])
const { module, site } = outsideSite(city, greyHouse.ids[0])
const { near, far } = checkLandmark(module, site, { top: 37.7, within: 0.5, outside: 1.6, budget: 16000, farBudget: 2500 })

test('the grey house replaces the house of the map', () => {
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter(({ id }) => id === greyHouse.ids[0]), [])
})

test('its round corner joins both fronts', () => {
  const walls = strips()
  const gap = ([x, , z], [a, , b]) => Math.hypot(x - a, z - b)
  assert.ok(gap(RIIA.at(RIIA.length, 0), walls[0].at(0, 0)) < 0.01)
  assert.ok(gap(FRONT.at(0, 0), walls.at(-1).at(walls.at(-1).length, 0)) < 0.01)
})

test('nobody sees through its walls', () => {
  for (const size of holesIn({ module, site })) assert.ok(size < LIMIT, `${size} m²`)
})

test('no two surfaces of a different look lie in one plane, because they would flicker', () => {
  for (const { ctx } of [near, far]) {
    const pairs = samePlane(Object.entries(ctx.builders).map(([name, b]) => [name, b.arrays()]), { gap: 0.0005, least: 0.05 })
    assert.deepEqual(pairs.slice(0, 12).map(({ a, b, area, at }) => [a.name, b.name, +area.toFixed(1), ...at.map(Math.round)].join(' ')), [])
  }
})

test('the menu leads to the street corner, and the player walks to the door of the museum but not through it', () => {
  const { from: [x, y, z] } = VIEWS.find(({ name }) => name === 'KGB cells museum')
  assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `ground ${city.terrain.ground(x, z)}`)
  const w = walkerIn(city)(x, z)
  const [ax, , az] = FRONT.at(DOOR, 0, 1.2)
  const [bx, , bz] = FRONT.at(DOOR, 0, -3)
  assert.ok(go(w, ax, az))
  assert.ok(!go(w, bx, bz, 4))
  assert.ok(!inside(RING, w.x, w.z))
})
