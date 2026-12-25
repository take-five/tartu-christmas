import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCity } from '../centre.js'
import { index, loadTown } from './town.js'
import { inside } from '../../src/geo/polygon.js'
import { ROOMS } from '../../src/rooms/list.js'

const centre = loadCity()
const city = loadTown([0, 0], [-1, 0], [0, -1], [-1, -1], [-2, 0], [-2, -1], [1, 0], [1, 1], [0, 1])
const { terrain, town } = city

test('the centre keeps its ground, its paths and its water', () => {
  for (let x = -760; x < 610; x += 13) for (let z = -750; z < 480; z += 13) {
    if (!inside(centre.area, x, z)) continue
    const y = centre.terrain.ground(x, z)
    assert.equal(terrain.ground(x, z), y)
    // A room has a floor of its own, and only the town knows it.
    if (!ROOMS.some((room) => room.covers(x, z))) assert.equal(terrain.walk(x, z, y + 0.2), centre.terrain.walk(x, z, y + 0.2))
    assert.equal(terrain.water(x, z), centre.terrain.water(x, z))
  }
})

test('the ground has no step where the centre ends', () => {
  const { x0, x1, z0, z1 } = centre.terrain.bounds
  let worst = 0
  const check = (x, z, dx, dz) => {
    // The wall of a quay is a real step.
    for (let d = -60; d < 10; d += 0.5) if (!terrain.banks.at(x + dx * d, z + dz * d)) worst = Math.max(worst, Math.abs(terrain.bed(x + dx * d, z + dz * d) - terrain.bed(x + dx * (d + 0.5), z + dz * (d + 0.5))))
  }
  for (let x = x0; x < x1; x += 11) check(x, z0, 0, -1), check(x, z1, 0, 1)
  for (let z = z0; z < z1; z += 11) check(x0, z, -1, 0), check(x1, z, 1, 0)
  assert.ok(worst < 0.75, `${worst}`)
})

test('two chunks have the same height along their border', () => {
  for (let z = 1; z < 767; z += 5) assert.ok(Math.abs(town.chunks.get('0,0').bed(768, z) - town.chunks.get('1,0').bed(768, z)) < 0.03)
})

test('the river goes on outside the centre and stops a walker, and the Sõpruse bridge carries one', () => {
  const [x, z] = [1152, 1021]
  assert.equal(terrain.water(x, z), false)
  assert.equal(terrain.water(x + 45, z + 45), true)
  const under = terrain.ground(x, z)
  const deck = terrain.walk(x, z, 1e3)
  assert.ok(deck > under + 5, `${deck} over ${under}`)
  // From one bank to the other without a step.
  const d = town.at(x, z).decks.find((k) => k.id === 29394278)
  let y = d.heights[0]
  for (let i = 1; i < d.line.length; i++) for (let t = 0; t <= 1; t += 0.1) {
    const next = terrain.walk(d.line[i - 1][0] + (d.line[i][0] - d.line[i - 1][0]) * t, d.line[i - 1][1] + (d.line[i][1] - d.line[i - 1][1]) * t, y)
    assert.ok(Math.abs(next - y) < 0.4, `step ${next - y} at part ${i}`)
    y = next
  }
})

test('a place without a loaded chunk has the rough relief', () => {
  const [x, z] = [-2300, 1500]
  assert.equal(town.at(x, z), undefined)
  assert.ok(Math.abs(terrain.bed(x, z)) < 60)
  assert.equal(terrain.water(x, z), false)
})

test('the border goes around the centre and all chunks inside it exist', () => {
  assert.ok(centre.area.every(([x, z]) => inside(index.area, x, z)))
  for (const [x, z] of index.area) assert.ok(town.exists.has(`${Math.floor(x / 768)},${Math.floor(z / 768)}`))
})

test('the railway has no gap at the border of a chunk', () => {
  const pair = loadTown([-2, 0], [-2, 1]).town
  const [a, b] = ['-2,0', '-2,1'].map((k) => pair.chunks.get(k).rails.flat())
  const nearBorder = (points) => points.filter(([, z]) => Math.abs(z - 768) < 0.01).map(([x]) => x).toSorted((p, q) => p - q)
  const [ends, starts] = [nearBorder(a), nearBorder(b)]
  assert.ok(ends.length > 5, `${ends.length} tracks cross`)
  assert.equal(starts.length, ends.length)
  ends.forEach((x, i) => assert.ok(Math.abs(x - starts[i]) < 0.3))
})
