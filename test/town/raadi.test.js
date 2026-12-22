import test from 'node:test'
import assert from 'node:assert/strict'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const city = loadTown([1, -3])
const at = walkerIn(city)
const HOUSES = {
  710646: { top: 31.1, outside: 2.1 },
  712857: { top: 33.8, outside: 1.2 },
  712398: { top: 43.1, within: 1.5, outside: 2 },
  30236937: { top: 31, within: 1.5, outside: 2 },
}
const WALLS = { 7106461: 25.7, 7106462: 24, 7106463: 20, 7106464: 20 }

test('the town does not draw its own houses at Raadi manor', () => {
  const drawn = [...city.town.at(1100, -2200).byTile.houses.values()].flat().map((h) => String(h.id))
  assert.deepEqual(drawn.filter((id) => id in HOUSES), [])
})

for (const [id, limits] of Object.entries(HOUSES)) test(`${id} follows the rules of all landmarks and has no hole`, () => {
  const { module, site } = outsideSite(city, Number(id))
  checkLandmark(module, site, { ...limits, rings: [site.house.ring] })
  assert.ok(Math.max(...holesIn({ module, site })) < 2.5)
})

for (const [id, top] of Object.entries(WALLS)) test(`stretch ${id} of the wall follows the rules of all landmarks`, () => {
  const { module, site } = outsideSite(city, Number(id))
  checkLandmark(module, site, { top, within: 5, outside: 3 })
})

test('the player walks through the arch, but not through a pier, a side door or the wall', () => {
  assert.ok(go(at(1034, -2297.5), 1060, -2277.5))
  assert.ok(!go(at(1036, -2291), 1053, -2277.6, 12))
  assert.ok(!go(at(1050, -2262), 1000, -2262, 20))
})

test('the player walks through the gate of the lime avenue and below the link of the manor', () => {
  assert.ok(go(at(950, -2212), 966, -2196))
  assert.ok(go(at(1186, -2079), 1203, -2059, 40))
})
