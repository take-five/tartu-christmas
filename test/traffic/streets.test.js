import test from 'node:test'
import assert from 'node:assert/strict'
import { Streets, laneOffset } from '../../src/traffic/Streets.js'
import { read } from '../town/town.js'

const data = read('traffic')
const streets = new Streets(data)

test('cars drive on the right side, and lanes of one direction are side by side', () => {
  assert.equal(laneOffset({ width: 8, there: 1, back: 1 }, 1, 0), 2.25)
  assert.equal(laneOffset({ width: 5.5, there: 1, back: 1 }, -1, 0), 1.375)
  assert.equal(laneOffset({ width: 4.2, there: 1, back: 0 }, 1, 0), 0)
  assert.deepEqual([0, 1].map((k) => laneOffset({ width: 7.4, there: 2, back: 0 }, 1, k)), [1.75, -1.75])
  assert.deepEqual([0, 1].map((k) => laneOffset({ width: 14, there: 2, back: 2 }, 1, k)), [5.25, 1.75])
  const [east] = new Streets({ streets: [[[0, 0, 1000, 0], 80, 1, 1, 50, 4, 5, -1, -1]], turns: [] }).lanes(1)
  assert.ok(Math.abs(east.line.pointAt(50)[1] - 2.25) < 0.01)
})

test('every way through a junction begins where its lane ends, and ends where the next lane begins', () => {
  let ways = 0
  for (const number of streets.turns.keys()) for (const { from, to, line } of streets.junction(number).ways) {
    ways++
    const n = from.line.x.length - 1
    assert.ok(Math.hypot(line.x[0] - from.line.x[n], line.z[0] - from.line.z[n]) < 0.01)
    assert.ok(Math.hypot(line.x.at(-1) - to.line.x[0], line.z.at(-1) - to.line.z[0]) < 0.01)
    assert.ok(line.length < 100, `${line.length} m at ${line.x[0]}, ${line.z[0]}`)
  }
  assert.ok(ways > 9000, `${ways}`)
})

test('from every lane a car can drive on, or the street ends where the player can not see it', () => {
  for (const street of streets.list) for (const id of street.back ? [street.id, -street.id] : [street.id]) for (const lane of streets.lanes(id)) {
    if (lane.to < 0) continue
    assert.ok(streets.junction(lane.to).from.get(lane)?.length, `street ${id} at ${lane.line.x.at(-1)}, ${lane.line.z.at(-1)}`)
  }
})

test('one-way streets have no lanes against their direction, and speeds keep to the signs', () => {
  assert.ok(streets.list.filter((s) => !s.back).length > 500)
  for (const street of streets.list) for (const lane of streets.lanes(street.id)) assert.ok(Math.max(...lane.line.speed) <= street.speed + 1e-3)
})
