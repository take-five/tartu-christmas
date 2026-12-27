import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blocksOf, partsOf, sizesOf } from '../../../src/globe/felt/figures/blocks.js'

/** Reads one channel of a block back, as a graphics chip does. */
function channel(block, at) {
  const [a, b] = [block[at], block[at + 1]]
  let bits = 0n
  for (let i = 0; i < 6; i++) bits |= BigInt(block[at + 2 + i]) << BigInt(i * 8)
  const steps = a > b ? [a, b, ...[1, 2, 3, 4, 5, 6].map((k) => ((7 - k) * a + k * b) / 7)] : Array(8).fill(a)
  return Array.from({ length: 16 }, (_, i) => steps[Number((bits >> BigInt(i * 3)) & 7n)])
}

/** Reads the colours of a block back. */
function colours(block, at) {
  const wide = (c) => [((c >> 11) & 31) * 255 / 31, ((c >> 5) & 63) * 255 / 63, (c & 31) * 255 / 31]
  const [a, b] = [0, 2].map((k) => wide(block[at + k] | (block[at + k + 1] << 8)))
  const between = (t) => a.map((v, i) => v * (1 - t) + b[i] * t)
  const four = [a, b, between(1 / 3), between(2 / 3)]
  return Array.from({ length: 16 }, (_, i) => four[(block[at + 4 + (i >> 2)] >> ((i & 3) * 2)) & 3])
}

test('a block of a soft change comes back almost the same', () => {
  const pixels = new Uint8Array(16 * 4)
  for (let i = 0; i < 16; i++) pixels.set([40 + i * 8, 200 - i * 6, 90 + i * 3, i * 17], i * 4)
  const block = blocksOf(pixels, 4, 4)
  assert.equal(block.length, 16)
  channel(block, 0).forEach((v, i) => assert.ok(Math.abs(v - i * 17) < 20, `share ${i}: ${v}`))
  colours(block, 8).forEach((rgb, i) => rgb.forEach((v, c) => assert.ok(Math.abs(v - pixels[i * 4 + c]) < 26, `pixel ${i}, ${c}: ${v}`)))
})

test('a block of one colour is not changed to another one', () => {
  const pixels = new Uint8Array(32).map((_, i) => (i % 2 ? 70 : 128))
  const block = blocksOf(pixels, 4, 2)
  assert.deepEqual([channel(block, 0), channel(block, 8)], [Array(16).fill(128), Array(16).fill(70)])
})

test('a picture has all sizes down to one pixel, and its four squares are taken apart', () => {
  const size = 8
  const rgba = new Uint8Array(size * size * 4 * 4)
  rgba.forEach((_, i) => { rgba[i] = [[10, 20, 30, 255], [40, 40, 40, 255], [50, 50, 50, 255], [60, 60, 60, 255]][Math.floor(i / (size * size * 4))][i % 4] })
  const { colours: colour, relief } = partsOf(rgba, size)
  assert.deepEqual([...colour.slice(0, 4), ...relief.slice(0, 2)], [10, 20, 30, 40, 50, 60])
  assert.deepEqual(sizesOf(colour, size, 4).map(({ width, data }) => [width, data.length]), [[8, 64], [4, 16], [2, 16], [1, 16]])
})
