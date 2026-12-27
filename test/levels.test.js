import test from 'node:test'
import assert from 'node:assert/strict'
import { FAR, MIDDLE, NEAREST, pickLevels } from '../src/people/levels.js'

const row = (n, gap) => Array.from({ length: n }, (_, i) => ({ x: (i + 1) * gap, y: 0, z: 0 }))
const all = () => true
const eye = { x: 0, y: 1.7, z: 0 }

test('the nearest people get the best level and the rest follow by distance', () => {
  const people = row(100, 1)
  pickLevels(people, eye, all)
  assert.equal(people.filter((p) => p.level === 0).length, NEAREST)
  assert.ok(people.slice(0, NEAREST).every((p) => p.level === 0))
  for (const p of people.slice(NEAREST)) assert.equal(p.level, p.x < MIDDLE ? 1 : 2)
})

test('a slower device draws fewer people with the best level', () => {
  const people = row(30, 1)
  pickLevels(people, eye, all, 6)
  assert.deepEqual(people.map((p) => p.level), [...Array(6).fill(0), ...Array(24).fill(1)])
})

test('people out of view or beyond the fog are not drawn', () => {
  const people = row(10, 20)
  const drawn = pickLevels(people, eye, (p) => p.x !== 40)
  assert.deepEqual(people.filter((p) => p.level === -1).map((p) => p.x), [40, 160, 180, 200])
  assert.equal(drawn.length, 6)
  assert.ok(drawn.every((p) => p.x <= FAR && p.x !== 40))
})

test('a small move does not switch the level back and forth', () => {
  const [p] = row(1, MIDDLE - 0.1)
  pickLevels([p], eye, all)
  const first = p.level
  p.x = MIDDLE + 0.3
  pickLevels([p], eye, all)
  assert.equal(p.level, first)
  p.x = MIDDLE * 1.2
  pickLevels([p], eye, all)
  assert.equal(p.level, 2)
})

test('people with steps of their own or of their character get a simpler level nearer to the player', () => {
  for (const own of [{ steps: [7, 20] }, { character: { steps: [7, 20] } }]) {
    const people = row(30, 1).map((p) => ({ ...p, ...own }))
    pickLevels(people, eye, all)
    assert.deepEqual([3, 10, 25].map((x) => people.find((p) => p.x === x).level), [0, 1, 2])
  }
})
