import test from 'node:test'
import assert from 'node:assert/strict'
import { ROOMS } from '../../src/rooms/list.js'
import { sightOf } from '../../src/rooms/mall/sight.js'

const roomOf = (name) => ROOMS.find((room) => room.name === name)
/** The numbers of the openings that a person at [u, v] can see, when the walls alone are in the way. */
const seen = (room, place) => room.openings.flatMap((opening, i) => (sightOf(room, opening)(...room.frame.at(...place)) ? [i] : []))

test('the walls of Tasku hide the doors at the other ends of the mall', () => {
  const room = roomOf('tasku')
  const doors = Object.fromEntries(['turu', 'turu 2', 'station', 'plasku', 'hotel', 'soola'].map((name, i) => [i, name]))
  const from = (...place) => seen(room, place).filter((i) => room.openings[i].door).map((i) => doors[i])
  assert.deepEqual(from(-10, 2), ['turu', 'turu 2'])
  assert.deepEqual(from(9, 20), [])
  // Through the front of the shop on the way to Soola street.
  assert.deepEqual(from(20, 24), ['soola'])
  assert.deepEqual(from(-28.7, 84), ['plasku'])
  assert.deepEqual(from(-14, 149), ['hotel'])
  assert.deepEqual(from(60, 14.3), ['soola'])
  assert.deepEqual(from(-4, 80), [])
})

for (const name of ['kaubamaja', 'kvartal', 'tasku', 'eeden']) test(`${name}: a person right in front of a door or a window sees the street through it`, () => {
  const room = roomOf(name)
  for (const opening of room.openings) for (const far of [0.1, 0.6, 1.5]) {
    const [left, right] = opening.sides.map((s) => s.in.at)
    const at = left.map((v, k) => (v + right[k]) / 2 + opening.frame.into[k] * far)
    assert.ok(sightOf(room, opening)(...at), `${opening.u} at ${far}`)
  }
})
