import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CIRCLE, TILES, isUnderGlass, outBy, tilesFrom } from '../../src/globe/circle.js'
import { cutMap } from '../../src/globe/cutMap.js'
import * as MODULES from '../../src/landmarks/index.js'
import { tileOf, keyOf } from '../../src/tiles/grid.js'
import { map } from './globe.js'

const cut = cutMap(map)
const needed = new Set(Object.values(MODULES).flatMap(({ ids, replaces = [] }) => [...ids, ...replaces]))

test('the map under the glass has only whole houses inside the circle, and everything that a landmark asks for', () => {
  const others = cut.buildings.filter(({ id }) => !needed.has(id))
  assert.ok(others.length > 250 && others.length < map.buildings.length)
  assert.deepEqual(others.filter(({ ring }) => !ring.every(([x, z]) => isUnderGlass(x, z))), [])
  for (const kind of ['buildings', 'decks', 'statues']) {
    assert.deepEqual(cut[kind].filter(({ id }) => needed.has(id)), map[kind].filter(({ id }) => needed.has(id)))
  }
  assert.deepEqual(cut.trees.filter(([x, z]) => !isUnderGlass(x, z)), [])
  assert.deepEqual([cut.water, cut.decks], [map.water, map.decks])
})

test('the list of tiles covers the whole circle and does not depend on the place of the player', () => {
  const keys = new Set(TILES.map(({ key }) => key))
  for (let x = -540; x <= 300; x += 20) for (let z = -440; z <= 400; z += 20) if (isUnderGlass(x, z)) assert.ok(keys.has(keyOf(...tileOf(x, z))), `${x}, ${z}`)
  assert.ok(TILES.length < 60)
  const [here, there] = [tilesFrom(50, -20, 100), tilesFrom(-480, 0, 100)]
  assert.deepEqual(new Set(here.map(({ key }) => key)), keys)
  assert.deepEqual(new Set(there.map(({ key }) => key)), keys)
  assert.equal(here[0].key, keyOf(...tileOf(50, -20)))
  assert.ok(here.filter(({ near }) => near).length <= 9)
  assert.ok(outBy(CIRCLE.x, CIRCLE.z) === 0)
})
