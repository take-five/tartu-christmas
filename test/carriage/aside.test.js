import test from 'node:test'
import assert from 'node:assert/strict'
import { cityColliders } from '../../src/city/paths.js'
import { clearInCity, clearInTiles } from '../../src/people/obstacles.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { keyOf, neighbours, tileOf } from '../../src/tiles/grid.js'
import { Track } from '../../src/carriage/Track.js'
import { CORNERS } from '../../src/carriage/route.js'
import { loadCentre } from '../scenes/world.js'

test('the tiles around a person tell the same free places beside the carriage as the whole centre, and tiles far away are not needed', () => {
  const { city } = loadCentre()
  const tiles = new Map()
  const lists = (x, z) => neighbours(...tileOf(x, z)).map(([tx, tz]) => {
    const key = keyOf(tx, tz)
    if (!tiles.has(key)) tiles.set(key, buildTile(tx, tz, false, city).colliders)
    return tiles.get(key)
  })
  const [slow, fast] = [clearInCity(city, cityColliders(city), 0.05), clearInTiles(city, lists, 0.05)]
  const track = new Track(CORNERS)
  const found = { true: 0, false: 0 }
  for (let s = 0; s < track.length; s += 1.5) {
    const [x, z] = track.pointAt(s)
    for (let dx = -6; dx <= 6; dx += 1.5) for (let dz = -6; dz <= 6; dz += 1.5) {
      const at = [x + dx, z + dz, city.terrain.walk(x + dx, z + dz, 1e3)]
      assert.equal(fast(...at), slow(...at), `at ${at}`)
      found[fast(...at)]++
    }
  }
  assert.ok(found.true > 1000 && found.false > 1000, JSON.stringify(found))
})
