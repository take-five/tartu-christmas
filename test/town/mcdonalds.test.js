import test from 'node:test'
import assert from 'node:assert/strict'
import { mcdonalds } from '../../src/landmarks/index.js'
import { loadTown, outsideSite } from './town.js'

const ID = 720411

test("McDonald's replaces its generic house", () => {
  const city = loadTown([0, 0])
  const houses = [...city.town.chunks.values()].flatMap((c) => [...c.byTile.houses.values()].flat())
  assert.ok(houses.length > 0)
  assert.deepEqual(houses.filter((h) => h.id === ID), [])
  assert.equal(outsideSite(city, ID).module, mcdonalds)
})
