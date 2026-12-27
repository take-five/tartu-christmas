import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readLevels } from '../../../src/globe/felt/figures/load.js'
import { keyAt } from '../../../src/globe/felt/heroes/toyTractor.js'
import { REACH } from '../../../src/people/material.js'
import { TRACTOR } from '../../../src/tractor/size.js'

/** The full speed of the tractor in metres per second, and the clicks of its sound in a second. */
const [SPEED, CLICKS] = [1.25, 6]

test('the key makes the clicks of the sound at full speed, and stands still when the tractor waits', () => {
  const click = keyAt(SPEED / CLICKS)
  assert.ok(Math.abs(keyAt(SPEED) - CLICKS * click) < 1e-9)
  const angles = Array.from({ length: 100 }, (_, i) => keyAt((SPEED * i) / 100))
  angles.slice(1).forEach((a, i) => assert.ok(a >= angles[i], 'the key turned back'))
  // Between two clicks it rests for about half of the time.
  assert.ok(angles.slice(1).filter((a, i) => a === angles[i]).length > 40)
})

test('the toy stays in the room that people leave for the tractor', () => {
  const zipped = gunzipSync(readFileSync(new URL('../../../public/globe/figures/tractor.bin.gz', import.meta.url)))
  const levels = readLevels(zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength))
  levels.forEach(({ index }, i) => assert.ok(index.count / 3 <= [20000, 6500, 1700][i], `level ${i}: ${index.count / 3}`))
  const { position } = levels[0].attributes
  const all = (read) => Array.from({ length: position.count }, (_, i) => read(i) * REACH)
  const [x, z] = [all((i) => position.getX(i)), all((i) => position.getZ(i))]
  assert.ok(Math.max(...z) <= TRACTOR.front, `front: ${Math.max(...z)}`)
  assert.ok(-Math.min(...z) <= TRACTOR.rear, `rear: ${-Math.min(...z)}`)
  // The heads of the screws may stand out by some millimetres.
  assert.ok(Math.max(...x) - Math.min(...x) <= TRACTOR.width + 0.01, `width: ${Math.max(...x) - Math.min(...x)}`)
})
