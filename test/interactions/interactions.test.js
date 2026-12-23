import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Interactions } from '../../src/interactions/Interactions.js'

// With yaw 0 the player looks towards -z.
const setUp = (props = {}) => {
  const walker = { x: 0, z: 0, yaw: 0, free: false, seat: null }
  return { walker, interactions: new Interactions({ walker, ...props }) }
}
const offer = (x, z, text = 'wave', reach = 3) => {
  const made = { x, z, reach, text, calls: 0, act: () => made.calls++ }
  return made
}

test('the nearest offer in reach and in front of the player is shown and accepted', () => {
  const { walker, interactions } = setUp()
  const [near, far, behind, distant] = [offer(0.5, -1.5), offer(0, -2.5), offer(0, 1), offer(0, -3.5)]
  for (const one of [distant, behind, far, near]) interactions.add(one)
  interactions.update()
  assert.equal(interactions.current, near)
  assert.equal(interactions.act(), true)
  assert.deepEqual([near, far, behind, distant].map(({ calls }) => calls), [1, 0, 0, 0])
  walker.yaw = Math.PI
  interactions.update()
  assert.equal(interactions.current, behind)
})

test('an offer to the side does not count, but one at the feet of the player does', () => {
  const { interactions } = setUp()
  interactions.add(offer(2, 0))
  interactions.update()
  assert.equal(interactions.current, null)
  const feet = offer(0.2, 0.4)
  interactions.add(feet)
  interactions.update()
  assert.equal(interactions.current, feet)
})

test('an owner can move and remove an offer, or give a list in each frame', () => {
  const { interactions } = setUp()
  const moving = offer(0, -9)
  const remove = interactions.add(moving)
  assert.equal(interactions.act(), false)
  moving.z = -2
  assert.equal(interactions.act(), true)
  remove()
  assert.equal(interactions.act(), false)
  assert.equal(moving.calls, 1)

  const listed = offer(0, -1)
  let list = []
  interactions.add(() => list)
  assert.equal(interactions.act(), false)
  list = [listed]
  assert.equal(interactions.act(), true)
  assert.equal(listed.calls, 1)
})

test('there is no offer in a flight, in a seat, or while the key belongs to a bus', () => {
  let isTaken = false
  const { walker, interactions } = setUp({ isTaken: () => isTaken })
  const one = offer(0, -1)
  interactions.add(one)
  const states = [[() => { walker.free = true }, () => { walker.free = false }], [() => { walker.seat = {} }, () => { walker.seat = null }], [() => { isTaken = true }, () => { isTaken = false }]]
  for (const [begin, end] of states) {
    begin()
    assert.equal(interactions.act(), false)
    assert.equal(interactions.current, null)
    end()
  }
  assert.equal(one.calls, 0)
  interactions.update()
  assert.equal(interactions.current, one)
})
