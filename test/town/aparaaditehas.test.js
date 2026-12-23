import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import * as aparaaditehas from '../../src/landmarks/aparaaditehas.js'
import { spot } from '../../src/landmarks/aparaaditehas/plan.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const [ID] = aparaaditehas.ids
const city = loadTown([-1, 1])
const chunk = city.town.at(-380, 1080)
const { module, site } = outsideSite(city, ID)

test('Aparaaditehas replaces the plain house, and no tree of the town stands in its yard', () => {
  assert.ok([...chunk.byTile.houses.values()].flat().every((h) => h.id !== ID))
  const [plot] = module.keepOut(site)
  assert.deepEqual(chunk.trees.filter(([x, z]) => inside(plot, x, z)), [])
})

test('Aparaaditehas follows the rules of all landmarks', () => {
  const { near } = checkLandmark(module, site, { top: 41.9, outside: 6, rings: module.keepOut(site), budget: 45000 })
  assert.ok(near.triangles < 45000, `${near.triangles}`)
  assert.ok(Math.max(...holesIn({ module, site })) < 1.2)
})

test('the player comes from Kastani street through the house into the yard, and the walls stop the player', () => {
  const w = walkerIn(city)(...spot([53, -6]))
  for (const place of [[53, 8], [53, 24], [40, 30], [80, 26]]) assert.ok(go(w, ...spot(place), 60), String(place))
  assert.ok(!go(w, ...spot([80, 5]), 8))
  assert.ok(!go(walkerIn(city)(...spot([30, -6])), ...spot([30, 10]), 8))
})
