import test from 'node:test'
import assert from 'node:assert/strict'
import { Fingers, REACH } from '../../src/player/touch/Fingers.js'

const WHEEL = [100, 500]
const near = (a, b) => assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-9), `${a} is not ${b}`)

test('one finger walks while another looks around', () => {
  const fingers = new Fingers()
  fingers.down(1, 100, 500, WHEEL)
  fingers.down(2, 800, 300, WHEEL)
  assert.equal(fingers.move(1, 100, 500 - REACH / 2), null)
  near(fingers.push, [0, 0.5])
  assert.deepEqual(fingers.move(2, 810, 295), [10, -5])
  near(fingers.push, [0, 0.5])
  fingers.up(2)
  near(fingers.push, [0, 0.5])
  fingers.up(1)
  assert.equal(fingers.push, null)
})

test('a push past the ring runs, and a small one does nothing', () => {
  const fingers = new Fingers()
  fingers.down(1, 100, 500, WHEEL)
  fingers.move(1, 100 + REACH, 500)
  near(fingers.push, [1, 0])
  assert.equal(fingers.runs, false)
  fingers.move(1, 100 + REACH * 2, 500)
  near(fingers.push, [1, 0])
  assert.equal(fingers.runs, true)
  fingers.move(1, 102, 501)
  near(fingers.push, [0, 0])
  assert.equal(fingers.runs, false)
})

test('a finger beside the wheel looks around, also on the left side of the screen', () => {
  for (const at of [[100, 200], [100 + REACH * 2, 500], [20, 20]]) {
    const fingers = new Fingers()
    fingers.down(1, ...at, WHEEL)
    assert.equal(fingers.stick, null)
    assert.deepEqual(fingers.move(1, at[0] + 5, at[1] - 3), [5, -3])
    assert.equal(fingers.push, null)
  }
})

test('a finger that looks does not walk when it slides over the wheel', () => {
  const fingers = new Fingers()
  fingers.down(1, 100, 200, WHEEL)
  assert.deepEqual(fingers.move(1, ...WHEEL), [0, 300])
  assert.equal(fingers.push, null)
})

test('a finger on the edge of the wheel does not walk before it slides', () => {
  const fingers = new Fingers()
  fingers.down(1, 100 + REACH, 500, WHEEL)
  near(fingers.push, [0, 0])
  fingers.move(1, 100 + REACH, 500 - REACH / 2)
  near(fingers.push, [0, 0.5])
})

test('a second finger on the wheel looks, and in a seat each finger looks', () => {
  const fingers = new Fingers()
  fingers.down(1, 100, 500, WHEEL)
  fingers.down(2, 120, 500, WHEEL)
  assert.deepEqual(fingers.move(2, 125, 500), [5, 0])
  near(fingers.push, [0, 0])
  const seated = new Fingers()
  seated.down(1, 100, 500, null)
  assert.equal(seated.push, null)
  assert.deepEqual(seated.move(1, 103, 504), [3, 4])
})

test('a finger that did not start on the picture does nothing', () => {
  const fingers = new Fingers()
  assert.equal(fingers.move(7, 10, 10), null)
  assert.equal(fingers.push, null)
})
