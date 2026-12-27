import test from 'node:test'
import assert from 'node:assert/strict'
import { fakeContext, fakeSounds } from '../../sound/fakeAudio.js'
import { ToyTractor, toyHeard } from '../../../src/globe/sound/ToyTractor.js'

const ear = { x: 0, y: 1.7, z: 0, yaw: 0 }
const tractor = (x, speed) => ({ key: 'tractor', kind: 'tractor', x, y: 0.9, z: 0, speed })

test('the toy ticks faster and louder with its speed, and is silent while it waits', () => {
  const [slow, full] = [0.4, 1.25].map((speed) => toyHeard(ear, tractor(2, speed)))
  assert.ok(full.gain > slow.gain && slow.gain > 0 && full.rate > slow.rate)
  assert.equal(full.rate, 1)
  assert.equal(toyHeard(ear, tractor(2, 0)).gain, 0)
  assert.equal(toyHeard(ear, undefined).gain, 0)
})

test('the toy is heard only from close by', () => {
  const at = (x) => toyHeard(ear, tractor(x, 1.25)).gain
  assert.ok(at(2) > 2 * at(6))
  assert.equal(at(15), 0)
})

test('a tractor in a frozen place makes no sound, and other vehicles have no toy sound', () => {
  const gainOf = (vehicles, isStill) => {
    const toy = new ToyTractor({ context: fakeContext(), sounds: fakeSounds(), world: {} })
    toy.update({ ear, vehicles, isStill })
    return toy.channel.level.gain.value
  }
  assert.ok(gainOf([tractor(2, 1)]) > 0)
  assert.equal(gainOf([tractor(2, 1)], () => true), 0)
  assert.equal(gainOf([tractor(2, 1)], (x) => x === 0), 0)
  assert.equal(gainOf([{ ...tractor(2, 1), kind: 'car' }]), 0)
})
