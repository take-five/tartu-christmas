import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync } from 'node:fs'
import { rng } from '../../src/random.js'
import { Performance } from '../../src/scenes/music/Performance.js'

const place = { near: 5, reach: 60, loudness: 1 }
const create = (name = 'roseBrass', options) => new Performance(name, place, { random: rng(2), first: [4, 6], pause: [20, 30], ...options })
const pass = (performance, seconds) => { for (let t = 0; t < seconds; t += 0.05) performance.update(0.05) }

test('a piece begins after some seconds, ends, and comes again after a pause', () => {
  const performance = create()
  pass(performance, 3.9)
  assert.equal(performance.at, null)
  pass(performance, 3)
  assert.ok(performance.at > 0 && performance.at < 3.1)
  pass(performance, performance.seconds)
  assert.equal(performance.at, null)
  pass(performance, 15)
  assert.equal(performance.at, null)
  pass(performance, 16)
  assert.ok(performance.at > 0)
})

test('nobody begins while something forbids it', () => {
  let isQuiet = false
  const performance = create('roseBrass', { mayStart: () => isQuiet })
  pass(performance, 60)
  assert.equal(performance.at, null)
  isQuiet = true
  pass(performance, 0.1)
  assert.ok(performance.at !== null && performance.at < 0.2)
})

test('the loudness and the notes belong to the recording', () => {
  for (const name of ['roseBrass', 'bourree']) {
    const performance = create(name)
    assert.ok(existsSync(new URL(`../../public/${performance.file}`, import.meta.url)))
    assert.deepEqual([performance.loud, performance.note], [0, null])
    const heard = []
    let last = -1
    for (performance.at = 0; performance.at < performance.seconds; performance.at += 0.02) {
      heard.push(performance.loud)
      const { note } = performance
      if (!note) continue
      assert.ok(note.index >= last && note.share >= 0 && note.share <= 1 && note.gap > 0, JSON.stringify(note))
      last = note.index
    }
    assert.ok(last > 100, `${last} notes`)
    for (const row of performance.slides ?? []) assert.match(row, new RegExp(`^[1-7]{${performance.notes.length}}$`))
    assert.ok(Math.min(...heard) === 0 && Math.max(...heard) > 0.9 && heard.every((v) => v <= 1))
  }
})
