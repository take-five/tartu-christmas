import test from 'node:test'
import assert from 'node:assert/strict'
import { VOICES, groupsHeard } from '../../src/sound/Crowd.js'

// The player looks to the north, so the east is on the right.
const ear = (x, z, yaw = 0) => ({ x, y: 1.7, z, yaw })
const crowd = (x, z, count = 10) => Array.from({ length: count }, (_, i) => ({ x: x + (i % 4), y: 0, z: z + (i >> 2) }))
const loudness = (groups) => Math.hypot(...groups.map((g) => g.gain))

test('a group keeps its place when the player walks past it', () => {
  const people = crowd(2, -20)
  const [south, west, east] = [ear(3, 0), ear(-20, -19), ear(26, -19)].map((e) => groupsHeard(e, people)[0])
  assert.deepEqual([south.x, south.z], [west.x, west.z])
  assert.ok(Math.abs(south.pan) < 0.2 && west.pan > 0.5 && east.pan < -0.5)
})

test('a turn moves the group to the other side', () => {
  const people = crowd(20, 0)
  assert.ok(groupsHeard(ear(0, 0), people)[0].pan > 0.5)
  assert.ok(groupsHeard(ear(0, 0, Math.PI), people)[0].pan < -0.5)
})

test('the murmur grows on the way to a group and is gone far away', () => {
  const people = crowd(2, 2)
  const [beside, near, far, away] = [6, 16, 40, 90].map((z) => loudness(groupsHeard(ear(4, z), people)))
  assert.ok(beside > 1.8 * near && near > 1.8 * far && far > 0)
  assert.equal(away, 0)
})

test('groups on two sides are heard as two sounds', () => {
  const heard = groupsHeard(ear(0, 0), [...crowd(-18, 0), ...crowd(14, 0)])
  assert.equal(heard.length, 2)
  assert.ok(Math.min(...heard.map((g) => g.pan)) < -0.5 && Math.max(...heard.map((g) => g.pan)) > 0.5)
})

test('one person alone hardly murmurs, and nobody makes no sound', () => {
  const [one, many] = [1, 12].map((count) => loudness(groupsHeard(ear(3, 6), crowd(2, 2, count))))
  assert.ok(one < 0.1 * many)
  assert.deepEqual(groupsHeard(ear(0, 0), []), [])
})

test('only the loudest groups have a voice, and a group that has one keeps it against a slightly louder one', () => {
  const people = Array.from({ length: 12 }, (_, i) => crowd(i * 12, 0)).flat()
  assert.equal(groupsHeard(ear(70, 5), people).length, VOICES)
  const pair = [...crowd(-40, 0), ...crowd(37, 0)]
  const only = (held) => groupsHeard(ear(0, 0), pair, new Set(held), 1).map((g) => g.key)[0]
  const loud = only([])
  const other = groupsHeard(ear(0, 0), pair).map((g) => g.key).find((key) => key !== loud)
  assert.equal(only([other]), other)
})
