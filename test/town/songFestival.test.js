import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import * as songFestival from '../../src/landmarks/songFestival.js'
import { spot } from '../../src/landmarks/songFestival/frame.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const [STAGE, ROWS, HOUSE] = songFestival.ids
const city = loadTown([-2, -2], [-2, -1])
const chunk = city.town.at(-1160, -860)
const at = walkerIn(city)

test('the stage replaces the plain houses, and no tree or lamp stands on its steps and benches', () => {
  const drawn = [...chunk.byTile.houses.values()].flat().map((h) => h.id)
  assert.ok(drawn.length > 0)
  assert.deepEqual(drawn.filter((id) => songFestival.ids.includes(id)), [])
  const [plot] = songFestival.keepOut({ id: STAGE })
  assert.deepEqual(chunk.trees.filter(([x, z]) => inside(plot, x, z)), [])
})

for (const [id, top] of [[STAGE, 35], [ROWS, 20.3], [HOUSE, 18.9]]) test(`part ${id} follows the rules of all landmarks`, () => {
  const { module, site } = outsideSite(city, id)
  const { near } = checkLandmark(module, site, { top, outside: 6, rings: module.keepOut({ id: STAGE }) })
  assert.ok(near.triangles < 25000, `${near.triangles}`)
  if (id === HOUSE) assert.ok(Math.max(...holesIn({ module, site })) < 1.2)
})

test('the player comes from the street through the gate, and goes down to the stage and up its steps to the back wall', () => {
  const w = at(...spot([1, 116]))
  for (const [u, t] of [[1, 104], [0.8, 74], [0.8, 40], [22, 26], [22, 8], [12, 1.5], [5, -14]]) assert.ok(go(w, ...spot([u, t]), 90), `stopped on the way to ${u}, ${t}`)
  assert.ok(Math.abs(w.y - 1.68 - 12.5) < 0.4, `${w.y}`)
  assert.ok(!go(w, ...spot([0, -30]), 8), 'the back wall stops the player')
})

test('the player goes from the steps along the raised walkway, and people pass below it', () => {
  const w = at(...spot([24, 0]))
  for (const place of [[36, 5], [46.5, 12], [55, 21], [59.6, 38], [51.5, 55]]) assert.ok(go(w, ...spot(place)), String(place))
  assert.ok(w.y > 10)
  const below = at(...spot([40, -2]))
  assert.ok(go(below, ...spot([38, 18])))
  assert.ok(below.y < 6)
})

test('the wall below the steps and the benches stop the player', () => {
  assert.ok(!go(at(...spot([0, 20])), ...spot([0, 0]), 8))
  assert.ok(!go(at(...spot([10, 38])), ...spot([10, 60]), 8))
})
