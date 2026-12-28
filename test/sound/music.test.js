import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { strikesBetween } from '../../src/sound/bellTimes.js'
import pieces from '../../src/scenes/music/pieces.json' with { type: 'json' }
import { SONGS, musicStep, speakersHeard } from '../../src/sound/Music.js'
import { createContext } from '../../src/tiles/buildTile.js'
import { SPEAKERS, SPEAKER_HEIGHT, place } from '../../src/square/layout.js'
import { addGlassHouses } from '../../src/square/market/glassHouse.js'

const speakers = SPEAKERS.map(({ u, v }) => {
  const [x, z] = place(u, v)
  return { x, y: SPEAKER_HEIGHT, z }
})
const ear = (x, z) => ({ x, y: 1.7, z, yaw: 0 })

test('the music comes from the speakers that hang on the glass houses', () => {
  assert.ok(speakers.length >= 4)
  const ctx = createContext()
  addGlassHouses(ctx, () => 0)
  const { position } = ctx.builders.paint
  for (const { x, y, z } of speakers) {
    const isDrawn = position.some((v, i) => i % 3 === 0 && Math.hypot(v - x, position[i + 1] - y, position[i + 2] - z) < 0.25)
    assert.ok(isDrawn, `no speaker is drawn at ${x}, ${z}`)
  }
})

test('the nearest speaker is the loudest, and the square is silent far away', () => {
  for (const [i, { x, z }] of speakers.entries()) {
    const gains = speakersHeard(ear(x, z), speakers).map(({ gain }) => gain)
    assert.equal(Math.max(...gains), gains[i])
  }
  assert.deepEqual(speakersHeard(ear(300, 300), speakers).map(({ gain }) => gain), speakers.map(() => 0))
})

test('a song is loaded near the market, plays there, and its memory is given back far away', () => {
  const step = (state) => musicStep({ away: 10, isLoaded: false, isLoading: false, isPlaying: false, now: 50, from: 0, ...state })
  assert.deepEqual(step({ away: 200 }), {})
  assert.deepEqual(step({ away: 90 }), { load: true })
  assert.deepEqual(step({ isLoading: true }), {})
  assert.deepEqual(step({ isLoaded: true }), { start: true })
  assert.deepEqual(step({ isLoaded: true, away: 90 }), {})
  // The pause between two songs.
  assert.deepEqual(step({ isLoaded: true, from: 55 }), {})
  assert.deepEqual(step({ isLoaded: true, isPlaying: true }), {})
  assert.deepEqual(step({ isLoaded: true, isPlaying: true, away: 90 }), { stop: true })
  assert.deepEqual(step({ isLoaded: true, away: 200 }), { drop: true })
})

test('every song and every piece has its file, and there is no other one', () => {
  const files = readdirSync(new URL('../../public/music', import.meta.url)).map((name) => `music/${name}`)
  assert.deepEqual(files.sort(), [...SONGS, ...Object.keys(pieces).map((name) => `music/${name}.mp4`)].sort())
})

test('the bell rings seven times, then pauses, and no strike is lost between two updates', () => {
  let count = 0
  for (let t = 0; t < 270; t += 0.1) count += strikesBetween(t, t + 0.1).length
  assert.equal(count, 7)
  assert.equal(strikesBetween(0, 34).length, 0)
  assert.equal(strikesBetween(0, 300).length, 14)
})
