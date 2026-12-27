import test from 'node:test'
import assert from 'node:assert/strict'
import { JUBILO, ROSE, WALTZ, read } from '../../../src/globe/sound/melodies.js'
import { AHEAD, Reader } from '../../../src/globe/sound/notes.js'
import { CHOIR, FIDDLE } from '../../../src/globe/sound/pieces.js'
import { SAMPLES, soundFor } from '../../../src/globe/sound/samples.js'
import { five, hertz, isInKey } from '../../../src/globe/sound/scale.js'
import { FORMS, LAYERS, composeDrops, composeTurn, layersFor } from '../../../src/globe/sound/turn.js'
import { rng } from '../../../src/random.js'
import { Performance } from '../../../src/scenes/music/Performance.js'

test('every bar of the tunes has its three beats, and every voice of the choir has the same length', () => {
  for (const text of [...WALTZ, ...Object.values(JUBILO).map(({ tune }) => tune)]) for (const bar of text.split(' | ')) assert.equal(read(bar).beats, 3, bar)
  for (const { tune, chords } of Object.values(JUBILO)) assert.equal(read(tune).beats, chords.split(' ').length * 3)
  assert.deepEqual(ROSE.map((voice) => read(voice).beats), [48, 48, 48, 48])
})

test('all instruments, the single notes and the fiddler stay in the key of the bell and of the wave', () => {
  const inKey = (note) => isInKey(Math.round(note)) && Math.abs(note - Math.round(note)) < 0.06
  for (const form of FORMS.keys()) for (const { note } of composeTurn(form, rng(form)).events) assert.ok(inKey(note), `${note}`)
  for (let seed = 0; seed < 50; seed++) for (const { note } of composeDrops(rng(seed))) assert.ok(inKey(note))
  for (const { note } of FIDDLE.events) assert.ok(inKey(note))
  for (let step = -10; step < 20; step++) assert.ok(isInKey(five(step)))
})

test('no strong note of the tune is a half tone away from its chord', () => {
  for (const form of FORMS.keys()) {
    const { events } = composeTurn(form, rng(3))
    const tune = events.filter(({ layer, gain }) => layer === 'box' && gain > 0.75)
    for (const { at, note } of tune) for (const other of events.filter((e) => e.layer !== 'box' && Math.abs(e.at - at) < 0.05)) {
      const apart = ((Math.round(note - other.note) % 12) + 12) % 12
      assert.ok(apart !== 1 && apart !== 11, `form ${form}, ${at.toFixed(1)} s: ${other.layer}`)
    }
  }
})

test('a turn has all instruments in the order of time, and slows down at its end', () => {
  const { events, seconds } = composeTurn(0, rng(1))
  assert.deepEqual(new Set(events.map(({ layer }) => layer)), new Set(LAYERS))
  events.forEach(({ at }, i) => assert.ok(at >= 0 && at < seconds && (i === 0 || at >= events[i - 1].at)))
  const starts = events.filter(({ layer }) => layer === 'pad').map(({ at }) => at)
  assert.ok(seconds - starts.at(-1) > starts.find((t) => t > 0) / 2)
})

test('every place adds an instrument, and all play at the end', () => {
  for (const all of [1, 2, 3, 4, 5]) {
    const counts = Array.from({ length: all + 1 }, (_, awake) => layersFor(awake, all))
    assert.equal(counts[0], 0)
    assert.equal(counts.at(-1), LAYERS.length)
    counts.forEach((n, i) => assert.ok(i === 0 || n > counts[i - 1], `${all}: ${counts}`))
  }
})

test('a page that stands still for some seconds gets the notes later and not all at once', () => {
  const reader = new Reader([0, 1, 2, 3].map((at) => ({ at })), 10)
  assert.deepEqual(reader.take(9.5).map(({ when }) => when), [10])
  const late = reader.take(15)
  assert.deepEqual(late.map(({ at }) => at), [1])
  assert.equal(late[0].when, 15)
  assert.deepEqual(reader.take(16).map(({ when }) => when), [16])
  assert.ok(AHEAD < 1)
})

test('mouths open with each note of the choir and close between two of them', () => {
  const song = new Performance(CHOIR, {}, { random: rng(1), first: [0, 0], pause: [1, 1] })
  const loudAt = (t) => { song.at = t; return song.loud }
  for (const [i, from] of CHOIR.notes.entries()) {
    assert.ok(loudAt(from + 0.1) > 0.5, `note ${i}`)
    if (i) assert.ok(loudAt(from - 0.08) < 0.6, `before note ${i}`)
  }
  assert.ok(CHOIR.seconds < 60 && FIDDLE.seconds < 60)
})

test('every note has a sound that is less than an octave away', () => {
  const played = [...FORMS.keys()].flatMap((form) => composeTurn(form, rng(1)).events)
  for (const { instrument, note } of [...played, ...CHOIR.events.map((e) => ({ ...e, instrument: 'pipe' })), ...FIDDLE.events.map((e) => ({ ...e, instrument: 'rubbed' }))]) {
    const { rate } = soundFor(instrument, note)
    assert.ok(rate > 0.5 && rate < 2, `${instrument} ${note}`)
  }
})

test('the sounds start and end in silence, and loops go round without a step', () => {
  const rate = 24000
  for (const { name, loop, make } of SAMPLES) for (const side of make(rate)) {
    const top = side.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    assert.ok(top > 0.1 && top < 1.6, `${name} ${top}`)
    if (!loop) {
      assert.ok(Math.abs(side[0]) < 0.06 && Math.abs(side.at(-1)) < 0.01, `${name} ${side[0]} ${side.at(-1)}`)
      continue
    }
    const step = side.reduce((max, v, i) => (i ? Math.max(max, Math.abs(v - side[i - 1])) : 0), 0)
    assert.ok(Math.abs(side[0] - side.at(-1)) <= step, name)
  }
})

test('each instrument is in tune at its own note', () => {
  const rate = 24000
  const strength = (side, hz) => {
    let [re, im] = [0, 0]
    const from = Math.round(rate * 0.1)
    for (let i = 0; i < rate; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / rate)
      re += side[from + i] * w * Math.cos((2 * Math.PI * hz * i) / rate)
      im += side[from + i] * w * Math.sin((2 * Math.PI * hz * i) / rate)
    }
    return Math.hypot(re, im)
  }
  for (const { name, note, make } of SAMPLES.filter(({ instrument }) => instrument)) {
    const [side] = make(rate)
    // Steps of a tenth of a half tone around the note.
    const near = Array.from({ length: 13 }, (_, k) => (k - 6) / 10).map((off) => ({ off, loud: strength(side, hertz(note + off)) })).sort((a, b) => b.loud - a.loud)[0]
    assert.ok(Math.abs(near.off) <= 0.1, `${name} is ${near.off} half tones away`)
  }
})
