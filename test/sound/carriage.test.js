import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bellSamples, carriageHeard, hoofStep } from '../../src/sound/Carriage.js'
import { unpack } from '../../src/sound/pack.js'

const RATE = 48000
const ear = { x: 0, y: 1.7, z: 0, yaw: 0 }
const loudest = (samples) => samples.reduce((top, v) => Math.max(top, Math.abs(v)), 0)

const file = readFileSync(new URL('../../public/hooves.bin', import.meta.url))
const hooves = unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
const sounds = new Map([...hooves, ['snow', { row: { count: 8 } }]])

test('the recorded steps are a small file with several variants of each', () => {
  assert.deepEqual([...hooves.keys()], ['stone', 'soft'])
  for (const { row } of hooves.values()) assert.ok(row.count >= 6)
  assert.ok(file.byteLength < 50_000)
})

test('no step repeats the recording of the step before it', () => {
  for (const floor of ['paving', 'snow', 'wood']) {
    const last = new Map()
    let before = []
    for (let i = 0; i < 200; i++) {
      const step = hoofStep(floor, sounds, last)
      for (const { name, k } of step) {
        assert.ok(k >= 0 && k < sounds.get(name).row.count)
        assert.notEqual(k, before.find((b) => b.name === name)?.k)
      }
      before = step
    }
  }
})

test('iron on stone is heard only on hard ground, and a step in snow is softer', () => {
  const [stone, snow] = ['paving', 'snow'].map((floor) => hoofStep(floor, sounds, new Map(), () => 0.5))
  assert.deepEqual(stone.map(({ name }) => name), ['stone'])
  assert.deepEqual(snow.map(({ name }) => name), ['soft', 'snow'])
  for (const { gain } of snow) assert.ok(gain < stone[0].gain)
})

test('the bells are short sounds that begin and end in silence', () => {
  for (const seed of [1, 2, 3]) {
    const samples = bellSamples(RATE, seed)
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
  assert.ok(on('snow').wheels < on('paving').wheels)
})
