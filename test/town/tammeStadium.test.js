import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { tammeStadium } from '../../src/landmarks/index.js'
import { DECK, DECK_RING, MASTS, spot } from '../../src/landmarks/tammeStadium/plan.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([-1, 1], [-1, 2])
const { module, site } = outsideSite(city, tammeStadium.ids[0])
// The masts and the goals stand around the pitch, far from the stand.
const { near, far } = checkLandmark(module, site, { top: 52.2, within: 0.6, outside: 175, budget: 40000, farBudget: 4500 })
const at = walkerIn(city)
const { height } = module.deck(site)

test('the stand replaces the house of the map', () => {
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter(({ id }) => id === tammeStadium.ids[0]), [])
})

test('the ground of the town stays below the steps and the level place of the stand', () => {
  for (let s = 1; s < 91; s += 3) for (const d of [-1.2, -4, -7, -12, -17]) {
    const [x, z] = spot(s, d)
    assert.ok(!inside(DECK_RING, x, z) || height(x, z) === -99 || height(x, z) > city.terrain.ground(x, z), `${s}, ${d}`)
  }
})

test('each mast stands on the ground', () => {
  for (const [x, z] of MASTS) assert.ok(Math.abs(site.ground(x, z) - 24.8) < 0.6)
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

test('the menu leads to the pitch, and the player climbs an aisle to the level place and goes down to the street', () => {
  const { from: [x, y, z] } = VIEWS.find(({ name }) => name === 'Tamme stadium')
  assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `ground ${city.terrain.ground(x, z)}`)
  const w = at(x, z)
  for (const [s, d] of [[29.5, 6], [29.5, 1], [37.7, 1], [37.7, -8.5]]) assert.ok(go(w, ...spot(s, d)), `stopped on the way to ${s}, ${d}`)
  assert.ok(Math.abs(w.y - 1.68 - DECK) < 0.1, `${w.y}`)
  for (const [s, d] of [[40, -14], [40, -20], [40, -25]]) assert.ok(go(w, ...spot(s, d)), `stopped on the way to ${s}, ${d}`)
})

test('the seats and the rooms stop the player', () => {
  const w = at(...spot(44, 1))
  assert.ok(!go(w, ...spot(44, -8), 5))
  const v = at(...spot(44, -12))
  assert.ok(!go(v, ...spot(60, -12), 8))
})
