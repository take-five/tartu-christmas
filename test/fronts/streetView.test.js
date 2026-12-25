import test from 'node:test'
import assert from 'node:assert/strict'
import { inside } from '../../src/geo/polygon.js'
import { loadCity, measureHouse, readFronts } from '../../tools/fronts/houses.mjs'
import { streetView } from '../../tools/fronts/streetView.mjs'

test('the street camera of the comparison stands outside of every house and landmark', () => {
  const fronts = readFronts().map(({ front }) => front)
  const city = loadCity(Object.fromEntries(fronts.map((f) => [f.id, f])))
  const blocked = fronts.filter((front) => {
    const [x, , z] = streetView(city, measureHouse(city, front.id, front), front).from
    return city.buildingLookup.at(x, z).some((b) => inside(b.ring, x, z))
  })
  assert.deepEqual(blocked.map((f) => f.address), [])
})
