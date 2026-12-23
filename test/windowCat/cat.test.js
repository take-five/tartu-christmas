import test from 'node:test'
import assert from 'node:assert/strict'
import { rng } from '../../src/random.js'
import { BONES, buildCat } from '../../src/windowCat/buildCat.js'
import { CatMind } from '../../src/windowCat/CatMind.js'
import { BOARD, DEPTH } from '../../src/windowCat/niche.js'

const after = (mind, seconds, eyes) => {
  for (let t = 0; t < seconds; t += 1 / 30) mind.update(1 / 30, eyes)
  return mind.pose
}

test('the cat stands on the board and fits between the glass and the room', () => {
  const { position, skinWeight, skinIndex, index } = buildCat()
  const axis = (k) => position.filter((_, i) => i % 3 === k)
  const [low, high] = [axis(1).reduce((a, b) => Math.min(a, b)), axis(1).reduce((a, b) => Math.max(a, b))]
  assert.ok(low > -0.012, `the lowest point is at ${low}`)
  assert.ok(high > 0.38 && high < 0.44)
  assert.ok(axis(2).reduce((a, b) => Math.max(a, b)) - axis(2).reduce((a, b) => Math.min(a, b)) < DEPTH)
  assert.ok(BOARD > 0)
  assert.ok(index.length / 3 < 60_000)
  assert.ok(skinIndex.every((b) => b < BONES.length))
  for (let i = 0; i < skinWeight.length; i += 4) assert.ok(Math.abs(skinWeight[i] + skinWeight[i + 1] + skinWeight[i + 2] + skinWeight[i + 3] - 1) < 1e-5)
})

test('the cat turns its head to a walker who comes near', () => {
  const mind = new CatMind(rng(1))
  const left = after(mind, 3, [2, 0, 2])
  assert.ok(mind.sees)
  assert.ok(Math.abs(left.yaw - Math.PI / 4) < 0.02)
  assert.ok(after(mind, 3, [-2, 0, 2]).yaw < -0.7)
  assert.ok(after(mind, 3, [0, -1, 2]).pitch > 0.4)
})

test('a walker far away or behind does not twist the neck', () => {
  const mind = new CatMind(rng(2))
  after(mind, 20, [0, 0, 30])
  assert.equal(mind.sees, false)
  assert.ok(Math.abs(mind.pose.yaw) < 0.75)
  assert.ok(Math.abs(after(mind, 5, [3, 0, -3]).yaw) <= 1.21)
})

test('the cat breathes, blinks and moves its ears and the tip of its tail', () => {
  const mind = new CatMind(rng(3))
  const poses = Array.from({ length: 900 }, () => structuredClone(mind.update(1 / 30, [0, 0, 3])))
  const range = (of) => Math.max(...poses.map(of)) - Math.min(...poses.map(of))
  assert.ok(range((p) => p.breath) > 0.95)
  assert.ok(range((p) => p.lids) > 0.85)
  assert.ok(range((p) => p.earL) > 0.1 && range((p) => p.earR) > 0.1)
  assert.ok(range((p) => p.tail[3]) > 0.3 && range((p) => p.tail[0]) < 0.08)
  const open = poses.filter((p) => p.lids < 0.3).length
  assert.ok(open > poses.length * 0.7, 'the eyes are open most of the time')
})
