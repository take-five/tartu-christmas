import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { pavingOf } from '../src/city/streets/paving.js'
import { Markings } from '../src/city/markings/Markings.js'
import { buildTile } from '../src/tiles/buildTile.js'
import { packed } from '../src/tiles/pack.js'
import { centreTile, tilesAround, tilesWithin } from '../src/tiles/grid.js'
import { groundMesh } from '../src/city/groundMesh.js'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import { loadCity } from './centre.js'

const city = loadCity()
const { ground, level, bed } = city.terrain

test('the centre tile changes only 16 m behind a border', () => {
  assert.deepEqual(centreTile(100, -5), [0, -1])
  const last = [0, 0]
  assert.equal(centreTile(143, 60, last), last)
  assert.equal(centreTile(-15, 60, last), last)
  assert.deepEqual(centreTile(145, 60, last), [1, 0])
  assert.deepEqual(centreTile(60, -17, last), [0, -1])
})

test('9 near and 40 far tiles surround the player, the own tile first', () => {
  const tiles = tilesAround([2, -3])
  assert.equal(new Set(tiles.map((t) => t.key)).size, 49)
  assert.equal(tiles[0].key, '2,-3')
  assert.ok(tiles.slice(0, 9).every((t) => t.near && Math.abs(t.tx - 2) <= 1 && Math.abs(t.tz + 3) <= 1))
  assert.ok(tiles.slice(9).every((t) => !t.near && Math.abs(t.tx - 2) <= 3 && Math.abs(t.tz + 3) <= 3))
})

test('the light level takes tiles by distance, and a step back changes nothing', () => {
  const reach = { view: 260, detail: 40 }
  const tiles = tilesWithin(64, 64, reach)
  assert.equal(tiles[0].key, '0,0')
  assert.deepEqual(tiles.filter((t) => t.near).map((t) => t.key), ['0,0'])
  assert.ok(tiles.length > 20 && tiles.length < 30, `${tiles.length}`)
  assert.equal(tilesWithin(1, 1, reach).filter((t) => t.near).length, 4)
  // The next tile gets its detail 40 m before its border, and keeps it up to 56 m.
  const [far, came, stays, gone] = [87, 89, 73, 71].reduce((all, x) => [...all, tilesWithin(x, 64, reach, all.at(-1))], []).map((list) => list.find((t) => t.key === '1,0').near)
  assert.deepEqual([far, came, stays, gone], [false, true, true, false])
})

test('every item is in exactly one tile', () => {
  for (const [kind, tiles] of Object.entries(city.byTile)) {
    const items = [...tiles.values()].flat()
    assert.equal(items.length, city[kind].length, kind)
    assert.equal(new Set(items).size, items.length, kind)
  }
})

test('neighbour tiles have the same height and normal along their border', () => {
  const border = ({ position, normal }, axis, at, step) => {
    const found = new Map()
    const row = 128 / step + 1
    for (let i = 0; i < row * row; i++) {
      if (position[i * 3 + axis] !== at) continue
      const along = position[i * 3 + 2 - axis]
      if (along % 8 === 0) found.set(along, [position[i * 3 + 1], ...normal.slice(i * 3, i * 3 + 3)])
    }
    return found
  }
  for (const [a, b] of [[2, 2], [2, 8], [8, 8]]) {
    for (const [axis, dx, dz] of [[0, 1, 0], [2, 0, 1]]) {
      const [tx, tz] = [-3, -1]
      const at = 128 * ((axis ? tz : tx) + 1)
      const one = border(groundMesh(city.terrain, tx, tz, a), axis, at, a)
      assert.equal(one.size, 17)
      assert.deepEqual(border(groundMesh(city.terrain, tx + dx, tz + dz, b), axis, at, b), one)
    }
  }
})

test('near and far tiles have equal lights and obstacles, and the far tile is much smaller', () => {
  const triangles = ({ parts }) => Object.values(parts).reduce((sum, p) => sum + (p.arrays.index?.length ?? 0) / 3, 0)
  let [near, far] = [0, 0]
  for (const [tx, tz] of [[0, 0], [-1, -2], [-4, -1], [1, -1], [3, 0], [4, 4]]) {
    const [n, f] = [buildTile(tx, tz, true, city), buildTile(tx, tz, false, city)]
    assert.deepEqual(f.lights, n.lights)
    assert.deepEqual(f.colliders, n.colliders)
    assert.deepEqual(f.trees, n.trees)
    near += triangles(n)
    far += triangles(f)
    for (const { arrays } of [...Object.values(n.parts), ...Object.values(f.parts)]) for (const list of Object.values(arrays)) assert.ok(list.every(Number.isFinite))
  }
  assert.ok(far < near / 5, `${far} of ${near}`)
})

test('a building stands on the terrain, also on a slope', () => {
  const steep = city.buildings.filter((b) => {
    const heights = b.ring.map((p) => ground(...p))
    return Math.max(...heights) - Math.min(...heights) > 3
  })
  assert.ok(steep.length > 20)
  for (const b of steep.slice(0, 25)) {
    const alone = Object.create(city, { byTile: { value: { ...Object.fromEntries(Object.keys(city.byTile).map((k) => [k, new Map()])), buildings: new Map([['0,0', [b]]]) } } })
    const { position } = buildTile(0, 0, false, alone).parts.plaster.arrays
    const lowest = Math.min(...b.ring.map((p) => ground(...p)))
    let bottom = Infinity
    for (let i = 0; i < position.length; i += 3) {
      if (b.ring.some((p, k) => distanceToSegment(position[i], position[i + 2], p, b.ring[(k + 1) % b.ring.length]) < 0.5)) bottom = Math.min(bottom, position[i + 1])
    }
    assert.ok(bottom <= lowest + 0.05 && bottom > lowest - 4, `building ${b.id}: ${bottom}, ground ${lowest}`)
  }
})

test('no lamp is in a building, in the river or in the market', () => {
  assert.ok(city.lamps.length > 600)
  for (const { x, z, y } of city.lamps) {
    assert.ok(!city.buildings.some((b) => inside(b.ring, x, z)), `building at ${x}, ${z}`)
    if (y === undefined) assert.ok(bed(x, z) > level, `river at ${x}, ${z}`)
  }
})

test('the worker sends what the builder returns, with packed meshes', async () => {
  const sent = []
  const canvas = { getContext: () => new Proxy({}, { get: (_, name) => (name === 'getImageData' ? () => ({ data: new Uint8ClampedArray(8) }) : () => {}), set: () => true }) }
  Object.assign(globalThis, { self: { postMessage: (data) => sent.push(structuredClone(data)) }, OffscreenCanvas: function () { return canvas } })
  await import('../src/tiles/worker.js')
  const read = (name) => readFileSync(new URL(`../public/${name}`, import.meta.url))
  const heights = read('heights.bin')
  self.onmessage({ data: { map: read('city.json').toString(), fronts: read('fronts.json').toString(), streets: read('streets.json').toString(), heights: heights.buffer.slice(heights.byteOffset, heights.byteOffset + heights.byteLength), markings: read('town/markings.json').toString() } })
  self.onmessage({ data: { tx: 0, tz: -1, near: true, job: 5 } })
  city.markings = new Markings(JSON.parse(read('town/markings.json')), pavingOf(city.streets))
  const tile = buildTile(0, -1, true, city)
  for (const [name, part] of Object.entries(tile.parts)) part.arrays = packed(name, part.arrays)
  // Without this message the test prints the difference of millions of numbers, which took 20 GB of memory.
  assert.ok(isDeepStrictEqual(sent, [structuredClone({ job: 5, wear: new Uint8Array(8), marks: city.markings.map(0, -1), ...tile })]), 'The worker sent another tile')
  assert.ok(sent[0].marks.length > 0)
})

test('the worker loads the globe first and then builds the tiles that were asked for in the meantime', async () => {
  const sent = []
  self.postMessage = (data) => sent.push(data.job)
  const read = (name) => readFileSync(new URL(`../public/${name}`, import.meta.url))
  const heights = read('heights.bin')
  self.onmessage({ data: { isGlobe: true, map: read('city.json').toString(), fronts: read('fronts.json').toString(), streets: read('streets.json').toString(), heights: heights.buffer.slice(heights.byteOffset, heights.byteOffset + heights.byteLength), markings: read('town/markings.json').toString() } })
  for (const job of [6, 7]) self.onmessage({ data: { tx: 0, tz: -1, near: false, job } })
  assert.deepEqual(sent, [])
  while (sent.length < 2) await new Promise((resolve) => setTimeout(resolve, 20))
  assert.deepEqual(sent, [6, 7])
})
