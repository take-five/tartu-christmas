import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { distanceToSegment } from '../src/geo/polygon.js'
import { Streets } from '../src/traffic/Streets.js'
import { VIEWS } from '../src/views.js'

test('each place has its own name and its group stays in one piece', () => {
  assert.equal(new Set(VIEWS.map((v) => v.name)).size, VIEWS.length)
  const changes = VIEWS.filter((v, i) => v.group !== VIEWS[i - 1]?.group)
  assert.equal(changes.length, new Set(VIEWS.map((v) => v.group)).size)
})

test('the player does not arrive on a street with cars', () => {
  const streets = new Streets(JSON.parse(readFileSync(new URL('../public/town/traffic.json', import.meta.url)))).list
  const inStreet = VIEWS.filter(({ from: [x, , z] }) => streets.some(({ points, width }) =>
    points.slice(1).some((p, i) => distanceToSegment(x, z, points[i], p) < width / 2)))
  assert.deepEqual(inStreet.map((v) => v.name), [])
})
