import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { FOUNTAIN, LANTERNS, PAVILIONS, RINK, STALLS, TREE, place } from '../src/square/layout.js'
import { createTerrain } from '../src/geo/terrain.js'

const url = (path) => new URL(`../${path}`, import.meta.url)
const file = readFileSync(url('public/heights.bin'))
const city = JSON.parse(readFileSync(url('public/city.json')))
const terrain = createTerrain(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), city)
const { ground, bed, walk, water, level, bounds } = terrain

const near = (actual, expected, tolerance, label) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual}, expected ${expected}`)
const deck = (name) => city.decks.find((d) => d.name === name)
const middle = ({ from, to }) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
const fromSea = (h) => h - 39.1

/** Walks along a line in steps of 0.2 m and returns the height after every step. */
function stroll(line, startY) {
  let y = startY
  const heights = []
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2)
    for (let k = 0; k <= n; k++) heights.push((y = walk(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, y)))
  }
  return heights
}
const extended = ([ax, az], [bx, bz], by) => {
  const l = Math.hypot(bx - ax, bz - az)
  const [dx, dz] = [((bx - ax) / l) * by, ((bz - az) / l) * by]
  return [[ax - dx, az - dz], [bx + dx, bz + dz]]
}
const biggestStep = (heights) => Math.max(...heights.slice(1).map((h, i) => Math.abs(h - heights[i])))

test('the file is small and every height is a sensible number', () => {
  assert.ok(statSync(url('public/heights.bin')).size <= 1.2e6)
  for (let x = bounds.x0; x <= bounds.x1; x += 7) {
    for (let z = bounds.z0; z <= bounds.z1; z += 7) assert.ok(ground(x, z) >= level && ground(x, z) < 45, `${x}, ${z}`)
  }
})

test('the market area is flat at 0', () => {
  for (let u = -38; u <= 108; u += 1) for (let v = -20; v <= 20; v += 1) assert.equal(Math.abs(ground(...place(u, v))), 0, `u=${u} v=${v}`)
  for (const { u, v } of [FOUNTAIN, RINK, TREE, ...PAVILIONS, ...STALLS, ...LANTERNS]) assert.equal(Math.abs(ground(...place(u, v))), 0)
})

test('the ground leaves the market without a step', () => {
  for (let u = -110; u < 180; u += 2) {
    for (let v = -90; v < 90; v += 2) {
      const [x, z] = place(u, v)
      if (Math.max(-38 - u, u - 108, Math.abs(v) - 20) > 6) continue
      near(ground(x + 0.5, z), ground(x, z), 0.15, `u=${u} v=${v}`)
    }
  }
})

test('Kissing Hill is about 33 m above the fountain', () => {
  let top = -Infinity
  for (let x = -530; x < -485; x++) for (let z = -140; z < -95; z++) top = Math.max(top, ground(x, z))
  near(top, 33, 1.5, 'top')
})

test('a person stays on the road under the hill bridges and on the deck above', () => {
  for (const [name, road, top] of [['Inglisild', 56.7, 63.4], ['Kuradisild', 61.7, 70.4]]) {
    const [x, z] = middle(deck(name))
    near(ground(x, z), fromSea(road), 0.6, `${name} ground`)
    near(walk(x, z, fromSea(road)), fromSea(road), 0.6, `${name} road`)
    near(walk(x, z, fromSea(top)), fromSea(top), 0.4, `${name} deck`)
  }
})

test('every bridge can be crossed in both directions', () => {
  for (const d of city.decks) {
    const path = extended(d.from, d.to, 3)
    for (const line of [path, path.toReversed()]) {
      const heights = stroll(line, ground(...line[0]))
      assert.ok(biggestStep(heights) <= 0.5, `${d.name ?? d.id}: step ${biggestStep(heights)}`)
      const half = heights[Math.floor(heights.length / 2)]
      assert.ok(half >= Math.min(...d.heights) - 0.1, `${d.name ?? d.id}: middle ${half}`)
    }
  }
})

test('every flight of stairs can be climbed and descended', () => {
  for (const s of city.stairs) {
    for (const [line, start, end] of [[s.line, s.bottom, s.top], [s.line.toReversed(), s.top, s.bottom]]) {
      const heights = stroll(line, start)
      // Where two flights meet, the way down can have a slightly larger drop.
      assert.ok(biggestStep(heights) <= 0.6, `stairs ${s.id}: step ${biggestStep(heights)}`)
      near(heights.at(-1), end, 0.35, `stairs ${s.id} end`)
    }
  }
})

test('the ground does not cover the stairs', () => {
  const covered = city.stairs.filter(({ line, bottom, top }) => {
    const [a, b] = [line[0], line.at(-1)]
    return line.length === 2 && ground((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) > (bottom + top) / 2 + 0.1
  })
  assert.deepEqual(covered.map((s) => s.id), [])
})

test('the river is level and its banks rise from the shoreline', () => {
  const { ring } = city.water.find((w) => w.kind === 'river')
  near(level, fromSea(31.4), 0.001, 'level')
  for (const [x, z] of ring) {
    if (x > bounds.x0 + 3 && x < bounds.x1 - 3 && z > bounds.z0 + 3 && z < bounds.z1 - 3) near(bed(x, z), level, 0.9, `shore ${x}, ${z}`)
  }
  for (const name of ['Kaarsild', 'Vabadussild', 'Rahu sild', 'Kroonuaia sild']) near(ground(...middle(deck(name))), level, 0.001, `water under ${name}`)
})

test('water is true in the river and false on a bridge, on land and on ponds', () => {
  const [x, z] = middle(deck('Kaarsild'))
  assert.equal(water(x, z), false)
  assert.equal(water(x + 15, z + 30), true)
  assert.equal(water(...place(0, 0)), false)
  assert.equal(water(-400, 0), false)
  for (const pond of city.water.filter((w) => w.kind === 'pond')) assert.equal(water(...pond.ring[0]), false)
})
