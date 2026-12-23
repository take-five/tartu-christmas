import test from 'node:test'
import assert from 'node:assert/strict'
import { bellSamples, carriageHeard, hoofSamples } from '../../src/sound/Carriage.js'

const RATE = 48000
const ear = { x: 0, y: 1.7, z: 0, yaw: 0 }
const loudest = (samples) => samples.reduce((top, v) => Math.max(top, Math.abs(v)), 0)

test('hooves and bells are short sounds that begin and end in silence', () => {
  for (const make of [hoofSamples, bellSamples]) for (const seed of [1, 2, 3]) {
    const samples = make(RATE, seed)
    assert.ok(loudest(samples) > 0.2 && loudest(samples) <= 1, `${loudest(samples)}`)
    assert.ok(Math.abs(samples[0]) < 0.01 && Math.abs(samples.at(-1)) < 0.01)
  }
})

test('the carriage is heard from its side, and not from far away', () => {
  const at = (x, extra) => carriageHeard(ear, { x, y: 1, z: 0, v: 1.8, floor: 'paving', ...extra })
  assert.ok(at(5).pan > 0.3 && at(-5).pan < -0.3)
  assert.ok(at(5).gain > at(20).gain)
  assert.equal(at(100).gain, 0)
})

test('the wheels are silent when they stand, and snow is softer than stone', () => {
  const on = (floor, v = 1.8) => carriageHeard(ear, { x: 3, y: 1, z: 0, v, floor })
  assert.equal(on('paving', 0).wheels, 0)
  assert.ok(on('snow').wheels < on('paving').wheels && on('snow').hoof < on('paving').hoof && on('snow').tone < on('paving').tone)
})
