import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, createMotion, play, rows } from '../src/people/playback.js'

const clips = {
  walk: { row: 0, frames: 37, duration: 37 / 30, speed: 1.2 },
  idle: { row: 38, frames: 138, duration: 4.6 },
}

test('the walk plays as fast as the person moves', () => {
  for (const [pace, scale] of [[0.6, 1], [1.2, 1], [1.3, 0.7]]) {
    const motion = createMotion('walk')
    let turns = 0
    let last = 0
    for (let i = 0; i < 6000; i++) {
      advance(motion, clips, 0.01, (pace * 0.01) / scale)
      if (motion.time < last) turns++
      last = motion.time
    }
    const cycles = turns + motion.time / clips.walk.duration
    const stride = clips.walk.speed * clips.walk.duration * scale
    assert.ok(Math.abs(cycles * stride - pace * 60) < 1e-6)
  }
})

test('feet stand still when the person does', () => {
  const motion = createMotion('walk', 0.4)
  advance(motion, clips, 1, 0)
  assert.equal(motion.time, 0.4)
})

test('clips blend without a jump, also when the person changes their mind', () => {
  const motion = createMotion('walk')
  const share = () => {
    const [a, b, w] = rows(motion, clips)
    return (a < 38 ? 1 - w : 0) + (b < 38 ? w : 0)
  }
  let last = share()
  assert.equal(last, 1)
  for (let i = 0; i < 100; i++) {
    play(motion, i > 5 && i < 15 ? 'walk' : 'idle')
    advance(motion, clips, 0.016, 0.01)
    const now = share()
    assert.ok(Math.abs(now - last) < 0.08, `step ${i}: ${last} to ${now}`)
    last = now
  }
  assert.equal(last, 0)
})

test('rows stay inside their clip', () => {
  const motion = createMotion('idle', 4.59)
  for (let i = 0; i < 500; i++) {
    advance(motion, clips, 0.05, 0)
    const [a] = rows(motion, clips)
    assert.ok(a >= 38 && a <= 38 + 138)
  }
})
