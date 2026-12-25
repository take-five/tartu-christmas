import test from 'node:test'
import assert from 'node:assert/strict'
import { closedBecause } from '../../tools/ways/closed.mjs'
import { seenFromOutside } from '../../tools/ways/follow.mjs'

const way = { line: [[0, 0], [10, 0]] }
const block = { x: 8, z: 0, long: 2, reason: 'way ends in a house', detail: 1 }

test('a way that ends in a house and joins no other way ends at a door', () => {
  assert.equal(closedBecause(block, way, [way, { line: [[0, 0], [0, 9]] }]), 'at a door')
  assert.equal(closedBecause(block, { line: way.line.toReversed() }, [way]), 'at a door')
  assert.equal(closedBecause({ ...block, reason: 'house', toEnd: true }, way, [way]), 'at a door')
})

test('a way that goes on in a house, or goes far into it, is not closed', () => {
  assert.equal(closedBecause(block, way, [way, { line: [[10, 0], [20, 0]] }]), null)
  assert.equal(closedBecause({ ...block, long: 30 }, way, [way]), null)
  assert.equal(closedBecause({ ...block, reason: 'house' }, way, [way]), null)
})

test('a way that begins at a door is the same as one that ends there', () => {
  const [found, seen] = seenFromOutside({ s: 0, to: 2, x: 2, z: 0 }, way)
  assert.deepEqual(found, { s: 8, to: 10, x: 2, z: 0 })
  assert.deepEqual(seen.line, [[10, 0], [0, 0]])
  assert.deepEqual(seenFromOutside({ s: 4, to: 6, x: 4, z: 0 }, way), [{ s: 4, to: 6, x: 4, z: 0 }, way])
})

test('ways inside a mall are closed', () => {
  assert.equal(closedBecause({ ...block, reason: 'house', long: 200, detail: 712317 }, way, []), 'inside Lõunakeskus')
})
