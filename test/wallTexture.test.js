import test from 'node:test'
import assert from 'node:assert/strict'
import { packWalls } from '../src/city/walls.js'

test('the roughness moves to the free channel of the colour, and the relief keeps two channels', () => {
  const colour = Uint8Array.of(10, 20, 30, 255, 40, 50, 60, 255)
  const detail = Uint8Array.of(1, 2, 3, 255, 4, 5, 6, 255)
  const { tone, relief } = packWalls(colour, detail)
  assert.deepEqual([...tone], [10, 20, 30, 3, 40, 50, 60, 6])
  assert.deepEqual([...relief], [1, 2, 4, 5])
})
