import test from 'node:test'
import assert from 'node:assert/strict'
import { ringingAt, strikesBetween } from '../../src/sound/bellTimes.js'
import { toneFor } from '../../src/sound/Music.js'
import { CAROLS, arrange, barsOf, toneNames } from '../../src/sound/carols.js'

const length = (bar) => bar.reduce((sum, { beats }) => sum + beats, 0)

for (const carol of CAROLS) {
  test(`${carol.name}: every bar is full and has a chord`, () => {
    const bars = barsOf(carol)
    if (carol.up) assert.equal(length(bars.shift()), carol.up)
    assert.deepEqual(bars.map(length), bars.map(() => carol.metre))
    assert.equal(carol.chords.split(' ').length, bars.length)
  })

  test(`${carol.name}: the first note of a bar fits the chord in most bars`, () => {
    const bars = barsOf(carol).slice(carol.up ? 1 : 0)
    const fits = carol.chords.split(' ').filter((names, i) => {
      const tones = toneNames(names.split('/')[0])
      // The seventh belongs to a dominant chord.
      return [...tones, (tones[0] + 10) % 12].includes(bars[i][0].midi % 12)
    })
    assert.ok(fits.length >= bars.length * 0.8, `${fits.length} of ${bars.length}`)
  })
}

test('the kannel can play every note without a large change of its sound', () => {
  const tones = Array.from({ length: 11 }, (_, i) => 43 + 4 * i)
  for (const { notes } of CAROLS.map(arrange)) for (const { midi } of notes) {
    const { rate } = toneFor(tones, midi)
    assert.ok(rate > 0.88 && rate < 1.13)
  }
})

test('the bell rings seven times, then pauses, and no strike is lost between two updates', () => {
  let count = 0
  for (let t = 0; t < 270; t += 0.1) count += strikesBetween(t, t + 0.1).length
  assert.equal(count, 7)
  assert.equal(strikesBetween(0, 34).length, 0)
  assert.equal(strikesBetween(0, 300).length, 14)
})
