import test from 'node:test'
import assert from 'node:assert/strict'
import { aimBenches } from '../src/city/benches.js'
import { GARLANDS, GLASS_HOUSES, GLASS_ROOM, RINK, SEAT_STEPS, TREE, locate } from '../src/square/layout.js'
import { loadCity } from './centre.js'

const city = loadCity()
const near = (x, z, r) => city.benches.filter((b) => Math.hypot(b.x - x, b.z - z) < r)
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]
const path = { line: [[-20, 5], [20, 5]] }

test('benches in a row stand along the row and look at the path', () => {
  const row = aimBenches([{ x: 0, z: 0 }, { x: 3, z: 0.2 }, { x: 6, z: 0 }], [{ line: [[9, -3], [9, 9]] }, path])
  for (const { facing } of row) assert.ok(facing[1] > 0.98)
})

test('benches in a circle look at its middle', () => {
  const circle = [0, 1, 2, 3, 4, 5].map((i) => ({ x: Math.cos(i) * 4, z: Math.sin(i) * 4 }))
  for (const { x, z, facing } of aimBenches(circle, [path])) assert.ok(dot(facing, [-x / 4, -z / 4]) > 0.9)
})

test('a single bench looks at the path, and a mapped direction wins', () => {
  assert.deepEqual(aimBenches([{ x: 0, z: 0 }], [path])[0].facing, [0, 1])
  const [north] = aimBenches([{ x: 0, z: 0, direction: 0 }], [path])
  assert.ok(north.facing[1] < -0.99)
})

test('the row and the circle in Ülejõe park are in order', () => {
  const row = near(228.8, -211.2, 4)
  assert.equal(row.length, 3)
  for (const b of row) assert.ok(Math.abs(dot(b.facing, [0.982, -0.19])) < 0.1)
  const circle = near(252, -270.4, 7)
  assert.equal(circle.length, 6)
  for (const b of circle) assert.ok(dot(b.facing, [252 - b.x, -270.4 - b.z]) > 3)
})

test('the square has only its real benches, and none in the market', () => {
  const square = near(30, -12, 75).map((b) => locate(b.x, b.z))
  assert.equal(square.length, 16)
  for (const [u, v] of square) {
    assert.ok(((u - RINK.u) / (RINK.ru + 1)) ** 2 + ((v - RINK.v) / (RINK.rv + 1)) ** 2 > 1)
    for (const p of [...GLASS_HOUSES, GLASS_ROOM, SEAT_STEPS, GARLANDS, TREE]) assert.ok(Math.hypot(u - p.u, v - p.v) > (p.radius ?? 1.5) + 0.8, `bench at ${u}, ${v}`)
  }
})
