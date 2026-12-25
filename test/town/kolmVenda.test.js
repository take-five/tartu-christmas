import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { kolmVenda } from '../../src/landmarks/index.js'
import { LINK, onPikk } from '../../src/landmarks/kolmVenda/plan.js'
import { LIMIT } from '../support/holes.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { loadTown, outsideSite } from './town.js'

const [N43, N45, N47] = kolmVenda.ids
const city = loadTown([0, -1], [1, -1])
/** Heights of the roof edges in the laser scan, and the outlines of the parts that stand out: balconies, boxes, frames, and the lamps on the path beside number 43. */
const HOUSES = [[N43, 8.6, 6.2, 25000], [N45, 12.95, 3.3, 25000], [N47, 12.95, 3.8, 25000]]
const built = new Map(HOUSES.map(([id, top, outside, budget]) => {
  const { module, site } = outsideSite(city, id)
  return [id, checkLandmark(module, site, { top, within: 0.7, outside, rings: [LINK], budget, farBudget: 3500 })]
}))

test('the three houses replace those of the map', () => {
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.deepEqual(houses.filter(({ id }) => kolmVenda.ids.includes(id)), [])
})

test('nobody sees through the walls of the three houses', () => {
  for (const id of kolmVenda.ids) for (const size of holesIn(outsideSite(city, id))) assert.ok(size < LIMIT, `${id}: ${size} m²`)
})

test('a low part joins the houses on the street, and the player cannot walk through it', () => {
  const rings = [...built.values()].flatMap(({ near }) => near.ctx.colliders.flatMap(({ ring }) => (ring ? [ring] : [])))
  const blocked = (place) => rings.some((ring) => inside(ring, ...place))
  for (const t of [5, 20, 31, 42]) {
    assert.ok(blocked(onPikk(t, 4)), `${t} m along the street`)
    assert.ok(!blocked(onPikk(t, -3.5)), `the pavement ${t} m along the street`)
  }
  const { position } = built.get(N45).near
  const above = position.filter((_, i) => i % 3 === 1 && inside([onPikk(29, 12), onPikk(29, 3), onPikk(34, 3), onPikk(34, 12)], position[i - 1], position[i + 1]))
  assert.ok(above.every((y) => y < 1), 'the joining part is low')
})
