import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { leCoq } from '../../src/landmarks/index.js'
import { BOX, BREWHOUSE, GATE, GATE_HOUSE, MALT, TOWER, spot } from '../../src/landmarks/leCoq/plan.js'
import { VIEWS } from '../../src/views.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { samePlane } from '../support/samePlane.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([-2, -1])
/** The flag is on top of the tower. The gate, the tanks and the fence stand beside their houses. */
const RULES = {
  [TOWER]: { top: 57.6, outside: 3.5, budget: 40000, farBudget: 4000 },
  [GATE]: { top: 27.8, outside: 30, budget: 16000, farBudget: 2500 },
  [MALT]: { top: 49.9, outside: 7.5, budget: 22000, farBudget: 2500 },
  [BREWHOUSE]: { top: 31.1, outside: 6.5, budget: 3000, farBudget: 700 },
  [BOX]: { top: 25.7, outside: 30, budget: 6000, farBudget: 1500 },
}
const parts = leCoq.ids.map((id) => {
  const { module, site } = outsideSite(city, id)
  return { id, module, site, ...checkLandmark(module, site, { within: 0.4, ...RULES[id] }) }
})

test('the brewery replaces its houses on the map', () => {
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter(({ id }) => leCoq.ids.includes(id)), [])
})

test('no tree stands in the drive to the gate', () => {
  const [ring] = leCoq.keepOut({ id: GATE })
  const trees = [...city.town.chunks.values()].flatMap((c) => c.trees)
  assert.ok(trees.length > 100)
  assert.deepEqual(trees.filter(([x, z]) => inside(ring, x, z)), [])
})

test('nobody sees through its walls', () => {
  for (const part of parts) for (const size of holesIn(part)) assert.ok(size < LIMIT, `${part.id}: ${size} m²`)
})

test('no two surfaces of a different look lie in one plane, because they would flicker', () => {
  for (const { near, far } of parts) for (const { ctx } of [near, far]) {
    const pairs = samePlane(Object.entries(ctx.builders).map(([name, b]) => [name, b.arrays()]), { gap: 0.0005, least: 0.05 })
    assert.deepEqual(pairs.slice(0, 12).map(({ a, b, area, at }) => [a.name, b.name, +area.toFixed(1), ...at.map(Math.round)].join(' ')), [])
  }
})

test('the menu leads to the gate, and the player walks to the glass doors but not through them', () => {
  const { from: [x, y, z] } = VIEWS.find(({ name }) => name === 'A. Le Coq brewery')
  assert.ok(Math.abs(y - 1.68 - city.terrain.ground(x, z)) < 0.1, `ground ${city.terrain.ground(x, z)}`)
  const w = walkerIn(city)(x, z)
  assert.ok(go(w, ...spot(4.7, 6)))
  assert.ok(go(w, ...spot(4.7, 1.2)))
  assert.ok(!go(w, ...spot(4.7, -3), 4))
  assert.ok(!inside(GATE_HOUSE, w.x, w.z))
})
