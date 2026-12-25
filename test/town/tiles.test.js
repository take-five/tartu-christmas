import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { FACADES } from '../../src/town/facades.js'
import { ChunkLoader } from '../../src/town/ChunkLoader.js'
import { GroundPatches } from '../../src/town/GroundPatches.js'
import { Town } from '../../src/town/Town.js'
import { TerrainWindow } from '../../src/light/TerrainWindow.js'
import { buildTile, createContext } from '../../src/tiles/buildTile.js'
import { TILE, tileOf, tilesAround } from '../../src/tiles/grid.js'
import { CHUNK } from '../../src/town/Chunk.js'
import { addHouse } from '../../src/town/house.js'
import { holesOf, worst } from '../support/holes.js'
import { index, loadTown, read } from './town.js'

const city = loadTown([3, 1], [2, 1], [1, 2], [-1, -2], [-1, 2], [0, 0])
// Annelinn, Karlova, Supilinn, the railway station and the edge of the centre.
const PLACES = { annelinn: [16, 10], karlova: [6, 12], supilinn: [-5, -8], station: [-6, 12], edge: [4, 4] }
const triangles = ({ parts }) => Object.values(parts).reduce((sum, p) => sum + (p.arrays.index?.length ?? 0) / 3, 0)

test('near and far tiles of the town have equal lights and obstacles, and cost little', () => {
  for (const [name, [tx, tz]] of Object.entries(PLACES)) {
    const [near, far] = [buildTile(tx, tz, true, city), buildTile(tx, tz, false, city)]
    assert.ok(near.trees.length + near.lights.length > 5, `${name} is empty`)
    assert.deepEqual(far.lights, near.lights)
    assert.deepEqual(far.colliders, near.colliders)
    for (const { arrays } of [...Object.values(near.parts), ...Object.values(far.parts)]) for (const list of Object.values(arrays)) assert.ok(list.every(Number.isFinite), name)
    assert.ok(triangles(near) < 90_000, `${name} near: ${triangles(near)}`)
    assert.ok(triangles(far) < 20_000, `${name} far: ${triangles(far)}`)
  }
})

test('the districts have the buildings that make them known', () => {
  const count = (cx, cz, type) => city.town.chunks.get(`${cx},${cz}`).houses.filter((h) => h.type === type).length
  assert.ok(count(3, 1, 4) > 60, 'panel blocks in Annelinn')
  assert.ok(count(-1, -2, 1) > 60, 'timber houses in Supilinn')
  for (const chunk of city.town.chunks.values()) for (const { type, height, ring } of chunk.houses) {
    assert.ok(FACADES[type])
    assert.ok(height > 0 && height < 100 && ring.length > 2)
  }
})

test('no building of the centre stands a second time in the town', () => {
  const middle = (ring) => [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  const centre = Object.getPrototypeOf(city).buildings.map((b) => middle(b.ring))
  const double = city.town.chunks.get('0,0').houses.filter((h) => {
    const [x, z] = middle(h.ring)
    return centre.some(([a, b]) => Math.hypot(a - x, b - z) < 1.5)
  })
  assert.deepEqual(double.map((h) => h.id), [])
})

test('the loader fetches near chunks first, tells the worker, and drops far ones', async () => {
  const [town, asked, posted] = [new Town(index), [], []]
  const loader = new ChunkLoader({ town, fetchText: async (name) => (asked.push(name), JSON.stringify(read(name.slice(0, -5)))), post: (m) => posted.push(m) })
  assert.equal(loader.ready(1000, 1000), false)
  await new Promise((done) => {
    loader.onChange = () => loader.waiting.size === 0 && loader.wanted.every((w) => town.chunks.has(w.key)) && done()
    loader.follow(1000, 1000)
  })
  assert.equal(asked[0], '1_1.json')
  assert.equal(loader.ready(1000, 1000), true)
  assert.deepEqual(posted.map((m) => `${m.chunk.join('_')}.json`).toSorted(), asked.toSorted())
  loader.fetchText = () => new Promise(() => {})
  loader.follow(-3000, 1000)
  assert.equal(town.chunks.size, 0)
  assert.equal(posted.filter((m) => m.drop).length, asked.length)
})

test('the loader asks for each chunk that a tile around the player touches, also at a corner', () => {
  const town = Object.assign(new Town(index), { exists: { has: () => true } })
  const loader = new ChunkLoader({ town, fetchText: () => new Promise(() => {}), post: () => {} })
  const missing = new Set()
  // The crossing of Kroonuaia and Herne, where the page stopped, and all places in one chunk with a step of 8 m.
  const places = [[-262, -487]]
  for (let x = 0; x < CHUNK; x += 8) for (let z = 0; z < CHUNK; z += 8) places.push([x, z])
  for (const [x, z] of places) {
    loader.expect(x, z)
    const asked = new Set(loader.wanted.map((w) => w.key))
    // The centre tile stays until the player is 16 m behind its border.
    const centres = new Set([-15.9, 0, 15.9].flatMap((i) => [-15.9, 0, 15.9].map((k) => tileOf(x + i, z + k).join())))
    for (const centre of centres) for (const { tx, tz } of tilesAround(centre.split(',').map(Number))) {
      for (const i of [-2, TILE + 2]) for (const k of [-2, TILE + 2]) {
        if (!asked.has(loader.keyAt(tx * TILE + i, tz * TILE + k))) missing.add(`${x}, ${z}`)
      }
    }
  }
  assert.deepEqual([...missing], [])
})

test('the worker has a chunk before the page may ask for its tiles', async () => {
  const [town, posted, early] = [new Town(index), [], []]
  const loader = new ChunkLoader({ town, fetchText: async (name) => JSON.stringify(read(name.slice(0, -5))), post: (m) => posted.push(m.chunk.join()) })
  loader.wanted = []
  const { set } = town.chunks
  town.chunks.set = (key, chunk) => {
    if (!posted.includes(key)) early.push(key)
    return set.call(town.chunks, key, chunk)
  }
  await loader.fetch(1, 1, '1,1')
  assert.deepEqual([posted, early], [['1,1'], []])
})

test('a chunk is read in small steps, and the town has it only when it is complete', () => {
  const [town, direct] = [new Town(index), new Town(index)]
  const steps = town.adding(0, 1, read('0_1'))
  let count = 0
  while (!steps.next().done) {
    count++
    assert.equal(town.chunks.size, 0)
  }
  assert.ok(count > 20, `${count}`)
  const [chunk, same] = [town.chunks.get('0,1'), direct.add(0, 1, read('0_1'))]
  assert.deepEqual(chunk.houses.map(({ roof, ...house }) => house), same.houses.map(({ roof, ...house }) => house))
  assert.deepEqual(chunk.byTile.trees, same.byTile.trees)
})

test('a tile at the border of a chunk waits for the next chunk too, because its last heights are there', () => {
  const town = new Town(index)
  const loader = new ChunkLoader({ town })
  town.add(0, 0, read('0_0'))
  assert.equal(loader.ready(3 * 128, 4 * 128), true)
  assert.equal(loader.ready(3 * 128, 5 * 128), false)
  town.add(0, 1, read('0_1'))
  assert.equal(loader.ready(3 * 128, 5 * 128), true)
})

test('a chunk that cannot be fetched does not stop the tiles, and is asked for again later', async (t) => {
  t.mock.method(console, 'warn', () => {})
  let [time, calls] = [0, 0]
  const town = new Town({ ...index, chunks: [[0, 0]] })
  const loader = new ChunkLoader({ town, now: () => time, post: () => assert.fail('nothing to send'), fetchText: async () => { calls++; throw new Error('offline') } })
  const settled = () => new Promise((done) => setTimeout(done, 5))
  loader.follow(100, 100)
  await settled()
  assert.equal(calls, 1)
  assert.equal(loader.ready(100, 100), true)
  assert.equal(town.chunks.size, 0)
  time = 5000
  loader.follow(100, 100)
  await settled()
  assert.equal(calls, 2)
})

test('patches cover exactly the missing tiles', () => {
  const patches = new GroundPatches(new THREE.Scene(), new THREE.MeshBasicMaterial(), (x) => x / 100)
  patches.show([{ key: '3,4', tx: 3, tz: 4 }])
  assert.equal(patches.mesh.visible, true)
  assert.equal(patches.mesh.geometry.drawRange.count, 96)
  const { position } = patches.mesh.geometry.attributes
  assert.deepEqual([position.getX(0), position.getZ(0), position.getX(24), position.getZ(24)], [384, 512, 512, 640])
  patches.show([])
  assert.equal(patches.mesh.visible, false)
})

test('the ground of the shaders follows the viewer', () => {
  const bed = (x, z) => (x + 2 * z) / 1000
  const window = new TerrainWindow(bed)
  for (const [x, z] of [[0, 0], [130, -70], [3000, -2000]]) {
    window.moveTo(x, z)
    window.fill()
    for (const [dx, dz] of [[0, 0], [-440, 440], [440, -440]]) assert.ok(Math.abs(window.at(x + dx, z + dz) - bed(x + dx, z + dz)) < 0.01)
  }
})

test('the houses of Annelinn have no hole in their walls or roof', () => {
  const open = city.town.chunks.get('3,1').houses.filter((house) => {
    const ctx = createContext()
    addHouse(ctx, house, { near: false, others: [], ground: () => 0 })
    return worst(holesOf(ctx.builders)) > 1.2
  })
  assert.deepEqual(open.map((h) => h.id), [])
})
