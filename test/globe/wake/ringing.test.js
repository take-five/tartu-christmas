import test from 'node:test'
import assert from 'node:assert/strict'
import { castBell } from '../../../src/globe/wake/ringing.js'
import { GREAT_BELL_SWING, TOWN_BELL, pullAt } from '../../../src/globe/wake/swing.js'

const RATE = 22050
/** Runs a generator to its end. */
const samplesOf = (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value } }
/** How strong a tone is in a part of a sound. */
function toneIn(samples, note, from, seconds = 0.5) {
  let [re, im] = [0, 0]
  for (let i = 0; i < seconds * RATE; i++) {
    const a = (2 * Math.PI * note * i) / RATE
    re += samples[from * RATE + i] * Math.cos(a)
    im += samples[from * RATE + i] * Math.sin(a)
  }
  return Math.hypot(re, im) / (seconds * RATE)
}

test('the bell has the tones of a real bell, and the deep hum stays longest', () => {
  const samples = samplesOf(castBell(RATE, { note: 400 }))
  assert.ok(samples.every((v) => Math.abs(v) <= 1))
  for (const share of [0.5, 1, 1.2, 1.5, 2]) assert.ok(toneIn(samples, 400 * share, 0) > 5 * toneIn(samples, 400 * share * 1.09, 0), `tone ${share}`)
  const left = (share) => toneIn(samples, 400 * share, 4) / toneIn(samples, 400 * share, 0)
  assert.ok(left(0.5) > left(2) && left(2) > left(3.01))
  assert.ok(Math.abs(samples.at(-1)) < 1e-3)
})

test('one pull gives a few strokes that become weaker, each when the bell is at its widest', () => {
  for (const { first, strokes, swingAt } of [TOWN_BELL, GREAT_BELL_SWING]) {
    assert.equal(strokes[0].at, first)
    assert.ok(strokes.length >= 3 && strokes.length <= 8)
    strokes.forEach(({ at, strength }, i) => {
      assert.ok(i === 0 || strength < strokes[i - 1].strength)
      assert.ok(Math.abs(swingAt(at)) > 0.9 * Math.abs(swingAt(at + 0.12)))
    })
  }
})

test('the rope and the bell hang still before the pull and long after it', () => {
  for (const t of [0, 60]) for (const move of [TOWN_BELL.swingAt, GREAT_BELL_SWING.swingAt, pullAt]) assert.ok(Math.abs(move(t)) < 1e-3)
  assert.ok(pullAt(0.3) > 0.9)
})
