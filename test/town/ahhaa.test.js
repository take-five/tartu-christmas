import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import * as ahhaa from '../../src/landmarks/ahhaa.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const [ID] = ahhaa.ids
const city = loadTown([0, 0], [1, 0])
const chunk = city.town.at(700, 400)
const { module, site } = outsideSite(city, ID)

test('AHHAA replaces the plain house, and no tree or lamp of the town stands in it', () => {
  assert.ok([...chunk.byTile.houses.values()].flat().every((h) => h.id !== ID))
  assert.deepEqual(chunk.trees.filter(([x, z]) => inside(site.ring, x, z)), [])
})

test('AHHAA follows the rules of all landmarks', () => {
  const { near } = checkLandmark(module, site, { top: 18.2, outside: 3.2, rings: module.keepOut(site) })
  assert.ok(near.triangles < 25000, `${near.triangles}`)
  assert.ok(Math.max(...holesIn({ module, site })) < 1.2)
})

test('the player walks over the square to the main door and past the long front, but not into the house or the rocket', () => {
  const w = walkerIn(city)(648, 352)
  for (const place of [[662, 362], [664, 384], [661, 390]]) assert.ok(go(w, ...place, 60), String(place))
  assert.ok(!go(w, 675, 395, 8))
  assert.ok(!go(walkerIn(city)(650, 370.5), 657.5, 370.5, 8))
  assert.ok(go(walkerIn(city)(664, 413), 698, 453, 60))
})

test('the player walks below the terrace of the café, and does not go into the house from there', () => {
  assert.ok(go(walkerIn(city)(698, 453), 714, 440, 40))
  assert.ok(go(walkerIn(city)(714, 440), 698, 453, 40))
  assert.ok(!go(walkerIn(city)(704, 446), 700, 436, 8))
})
