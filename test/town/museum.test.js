import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { checkLandmark, holesIn } from '../support/landmark.js'
import { go, walkerIn } from '../support/walk.js'
import { loadTown, outsideSite } from './town.js'

const [FRONT, REAR] = [6709497, 6109929]
const city = loadTown([1, -3])
const chunk = city.town.at(1300, -1720)
const at = walkerIn(city)

test('a landmark outside the centre replaces the generic house, and clears trees and lamps', () => {
  const drawn = [...chunk.byTile.houses.values()].flat().map((h) => h.id)
  assert.equal(chunk.houses.find((h) => h.id === FRONT).landmark, true)
  assert.ok(drawn.length > 10 && !drawn.includes(FRONT))
  const plots = city.landmarks.filter((l) => l.outside).flatMap((l) => l.module.keepOut?.(l) ?? [])
  const things = [...chunk.trees, ...[...chunk.byTile.lamps.values()].flat().map(({ x, z }) => [x, z])]
  assert.ok(plots.length && things.length)
  assert.deepEqual(things.filter(([x, z]) => plots.some((ring) => inside(ring, x, z))), [])
})

test('the site has the ground of the town', () => {
  assert.equal(outsideSite(city, FRONT).site.ground(1210, -1690), city.terrain.ground(1210, -1690))
})

for (const [id, top] of [[FRONT, 32.3], [REAR, 28.8]]) test(`museum part ${id} follows the rules of all landmarks and has no hole`, () => {
  const { module, site } = outsideSite(city, id)
  checkLandmark(module, site, { top, rings: module.keepOut(site) })
  assert.ok(Math.max(...holesIn({ module, site })) < 1.2)
})

test('the player walks below the roof of the museum to the doors, and not through them', () => {
  const w = at(1190, -1693)
  assert.ok(go(w, 1240, -1692.5))
  assert.ok(go(w, 1273, -1692))
  assert.ok(Math.abs(city.terrain.walk(w.x, w.z, 60) - 17.95) < 0.1, 'on the floor in front of the doors')
  assert.ok(!go(w, 1290, -1692, 8))
})

test('people go below the museum along the pond', () => {
  const w = at(1278, -1755)
  assert.ok(go(w, 1322, -1668, 90))
  assert.ok(w.y < 15)
})
