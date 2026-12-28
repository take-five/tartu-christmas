import test from 'node:test'
import assert from 'node:assert/strict'
import { quietFor, strikesBetween } from '../../src/sound/bellTimes.js'
import { concertHeard, nextStep, LOAD } from '../../src/sound/Concerts.js'

const concert = { file: 'music/roseBrass.mp4', x: 0, y: 1.6, z: 0, near: 5, reach: 60, loudness: 0.8, at: 10 }
const ear = (x, z, yaw = 0) => ({ x, y: 1.7, z, yaw })
const loud = (x, z) => concertHeard(ear(x, z), concert).gain

test('music is loud at its place, softer far away, and silent at its reach', () => {
  const gains = [0, 5, 10, 20, 40, 59].map((away) => loud(0, away))
  for (const [i, gain] of gains.entries()) if (i > 1) assert.ok(gain < gains[i - 1], gains.join())
  assert.equal(gains[0], 0.8)
  assert.equal(loud(0, 60), 0)
  assert.equal(loud(-200, 0), 0)
})

test('the music stays at its place when the player turns', () => {
  // The player stands south of the music. With yaw 0 the player looks along -z, to the music.
  const side = (yaw) => concertHeard(ear(0, 15, yaw), concert).pan
  assert.ok(Math.abs(side(0)) < 0.01 && Math.abs(side(Math.PI)) < 0.01)
  // A turn to the left brings the music to the right ear.
  assert.ok(side(Math.PI / 2) > 0.6 && side(-Math.PI / 2) < -0.6)
  for (const yaw of [0, 1, 2, 3]) assert.equal(concertHeard(ear(0, 15, yaw), concert).gain, concertHeard(ear(0, 15), concert).gain)
})

test('the music passes from one side to the other when the player walks past', () => {
  // The player walks along +x and looks there, with the music on the left.
  const pans = [-30, -10, 0, 10, 30].map((x) => concertHeard(ear(x, 8, -Math.PI / 2), concert))
  for (const { pan } of pans) assert.ok(pan < 0)
  assert.ok(pans[2].pan < pans[0].pan && pans[2].pan < pans[4].pan)
})

test('a recording is loaded only near its place, and starts at the present moment of the piece', () => {
  const step = (state, more) => nextStep({ isLoaded: false, isLoading: false, began: null, now: 100, gain: 0.5, away: 10, ...state }, { ...concert, ...more })
  assert.deepEqual(step({ away: concert.reach + LOAD + 1, gain: 0 }), {})
  assert.deepEqual(step({ away: concert.reach + LOAD - 1, gain: 0 }), { load: true })
  assert.deepEqual(step({ isLoading: true }), {})
  assert.deepEqual(step({ isLoaded: true }), { start: 10 })
  // In a pause and out of its reach nothing plays.
  assert.deepEqual(step({ isLoaded: true }, { at: null }), {})
  assert.deepEqual(step({ isLoaded: true, gain: 0 }), {})
})

test('music stops at the end of a piece and out of its reach, and the people follow the sound', () => {
  const step = (state, more) => nextStep({ isLoaded: true, isLoading: false, began: 90, now: 100, gain: 0.5, away: 10, ...state }, { ...concert, ...more })
  assert.deepEqual(step(), {})
  assert.deepEqual(step({}, { at: null }), { stop: true })
  assert.deepEqual(step({ gain: 0 }), { stop: true })
  // The sound was off for some time, so the piece goes on where it stopped.
  assert.deepEqual(step({}, { at: 42 }), { sync: 10 })
  assert.deepEqual(step({}, { at: 10.05 }), {})
})

test('the quiet time ends with the first strike of the bell', () => {
  for (const time of [0, 20, 59, 100, 200, 300, 700]) {
    const quiet = quietFor(time)
    if (quiet > 0) {
      assert.deepEqual(strikesBetween(time, time + quiet - 0.01), [])
      assert.equal(strikesBetween(time, time + quiet + 0.01).length, 1)
    } else assert.ok(strikesBetween(time - 4, time + 4).length > 0)
  }
  assert.equal(quietFor(40), 0)
  assert.equal(quietFor(100), 175)
})
