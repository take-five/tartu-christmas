import test from 'node:test'
import assert from 'node:assert/strict'
import { ROOMS } from '../../src/rooms/list.js'
import { sightOf, storeysSeen } from '../../src/rooms/mall/sight.js'

const roomOf = (name) => ROOMS.find((room) => room.name === name)
/** The numbers of the openings that a person at [u, v] can see, when the walls alone are in the way. */
const seen = (room, place) => room.openings.flatMap((opening, i) => (sightOf(room, opening)(...room.frame.at(...place)) ? [i] : []))

test('the walls of Tasku hide the doors at the other ends of the mall', () => {
  const room = roomOf('tasku')
  const doors = Object.fromEntries(['turu', 'turu 2', 'station', 'plasku', 'hotel', 'soola', 'gallery'].map((name, i) => [i, name]))
  const on = (y) => (...place) => seen(room, place).filter((i) => room.openings[i].door && room.openings[i].y === y).map((i) => doors[i])
  const from = on(0)
  assert.deepEqual(from(-10, 2), ['turu', 'turu 2'])
  assert.deepEqual(from(9, 20), [])
  // Through the front of the shop on the way to Soola street.
  assert.deepEqual(from(20, 24), ['soola'])
  assert.deepEqual(from(-28.7, 84), ['plasku'])
  assert.deepEqual(from(-14, 149), ['hotel'])
  assert.deepEqual(on(room.hall.storeys[1].y)(7, 148), ['gallery'])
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

test('a storey of Kaubamaja is drawn when a hole in the floors shows it, and not from the shops around it', () => {
  const room = roomOf('kaubamaja')
  const all = storeysSeen(room, 0)
  const from = (u, v, storey, isInPicture = () => true) => {
    const [x, z] = room.frame.at(u, v)
    return [...all({ eye: { x, y: room.hall.storeys[storey].y + 1.68, z } }, isInPicture)].sort()
  }
  // Beside the escalators all floors can be in the picture.
  assert.deepEqual(from(48, 45, 1), [0, 1, 2, 3])
  // At the doors to Vabaduse avenue the walls hide the escalators.
  assert.deepEqual(from(54, 91, 0), [0])
  assert.deepEqual(from(3, 17, 1), [1])
  // The camera looks away from the holes.
  assert.deepEqual(from(48, 45, 2, () => false), [2])
  // A person on the street sees the floor behind the door and what is above its holes.
  assert.deepEqual([...all({ from: [1] }, () => true)], [1, 2, 3])
  assert.deepEqual([...all({ from: [] }, () => true)], [])
})

test('the floor above stays in the picture while the player rides up to it and looks at the ceiling', () => {
  const room = roomOf('kaubamaja')
  const all = storeysSeen(room, 0)
  const [x, z] = room.frame.at(46.05, 46)
  for (let y = 4; y < 5.07 + 0.29; y += 0.1) {
    const eye = { x, y, z }
    assert.ok(all({ eye }, (box) => box.containsPoint(eye)).has(2), `eyes at ${y}`)
  }
})
