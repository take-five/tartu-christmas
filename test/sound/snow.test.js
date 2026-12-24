import test from 'node:test'
import assert from 'node:assert/strict'
import { snowSamples } from '../../src/sound/Snow.js'

const RATE = 48000
const loudness = (samples) => Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)

test('a snowball makes a short soft sound without a click at its start and its end', () => {
  for (const seed of [1, 2, 3]) {
    const samples = snowSamples(RATE, seed)
    assert.ok(samples.length / RATE < 0.3)
    assert.ok(samples.every((v) => Math.abs(v) < 0.9))
    assert.ok(Math.max(...samples.map(Math.abs)) > 0.1)
    assert.ok(Math.abs(samples[0]) < 0.01 && Math.abs(samples.at(-1)) < 0.01)
    const [begin, end] = [samples.slice(0, RATE * 0.05), samples.slice(RATE * 0.15)]
    assert.ok(loudness(begin) > loudness(end) * 3)
  }
  assert.notDeepEqual(snowSamples(RATE, 1), snowSamples(RATE, 2))
})
