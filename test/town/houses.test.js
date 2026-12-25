import test from 'node:test'
import assert from 'node:assert/strict'
import { createContext } from '../../src/tiles/buildTile.js'
import { lifted } from '../../src/tiles/lifted.js'
import { CHUNK, SIDE } from '../../src/town/Chunk.js'
import { addTown } from '../../src/town/addTown.js'
import { FACADES } from '../../src/town/facades.js'
import { storeysOf } from '../../src/town/house.js'
import { index, loadTown } from './town.js'

test('every house of a chunk stands in one of its tiles', () => {
  const lost = []
  const city = loadTown(...index.chunks)
  for (const [cx, cz] of index.chunks) {
    const chunk = city.town.at(cx * CHUNK + 1, cz * CHUNK + 1)
    const drawn = new Set()
    for (let x = 0; x < SIDE; x++) for (let z = 0; z < SIDE; z++) for (const h of chunk.of('houses', cx * SIDE + x, cz * SIDE + z)) drawn.add(h.id)
    lost.push(...chunk.houses.filter((h) => !h.landmark && !drawn.has(h.id)).map((h) => h.id))
  }
  assert.deepEqual(lost, [])
})

test('every house has a whole number of its own, because its colours and its chimney come from it', () => {
  const ids = [...loadTown(...index.chunks).town.chunks.values()].flatMap((chunk) => chunk.houses.map((h) => h.id))
  assert.deepEqual(ids.filter((id) => !Number.isInteger(id)), [])
  assert.equal(new Set(ids).size, ids.length)
})

test('a house of the town with a description shows the described windows', () => {
  const city = loadTown([0, 1])
  // Four corners with three numbers for each pane of glass, in the tile of the green timber house in Karlova.
  const panes = (fronts) => {
    const ctx = createContext()
    addTown(ctx, { town: city.town, terrain: city.terrain, labels: { signs: {} }, fronts }, 4, 6, true, lifted)
    return ctx.window.position.length / 12
  }
  const front = (windows) => ({ 713950: { id: 713950, walls: [{ ringPoint: 10, windows }] } })
  assert.equal(panes(front([{ x: [2, 6, 9], y: 2, w: 1, h: 1.7 }])) - panes(front([])), 3)
})

test('a narrow high shop has storeys above its glass, and a hall has none', () => {
  const [SHOP, OFFICE] = [FACADES[6], FACADES[8]]
  assert.deepEqual(storeysOf(SHOP, 12, 600), { floors: 3, ground: 4.5, upper: 3.75 })
  assert.deepEqual(storeysOf(SHOP, 12, 4000), { floors: 1, ground: 12, upper: 0 })
  assert.deepEqual(storeysOf(SHOP, 5, 600), { floors: 1, ground: 5, upper: 0 })
  assert.deepEqual(storeysOf(OFFICE, 14, 600), { floors: 4, ground: 3.5, upper: 3.5 })
})
