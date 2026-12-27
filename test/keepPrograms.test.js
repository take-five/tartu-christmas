import test from 'node:test'
import assert from 'node:assert/strict'
import { keepPrograms } from '../src/render/keepPrograms.js'

test('a program stays after its last material, and each one is kept once', () => {
  const programs = [{ usedTimes: 1 }, { usedTimes: 3 }]
  const renderer = { info: { programs } }
  keepPrograms(renderer)
  keepPrograms(renderer)
  programs.push({ usedTimes: 1 })
  keepPrograms(renderer)
  assert.deepEqual(programs.map(({ usedTimes }) => usedTimes), [2, 4, 2])
})
