import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { unpack } from '../../src/sound/pack.js'

const file = readFileSync(new URL('../../public/sound.bin', import.meta.url))
const pack = unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))

test('the file has every sound that the city plays, as MP4 audio', () => {
  assert.deepEqual([...pack.keys()], ['murmur', 'murmur2', 'snow', 'paving', 'wood', 'engine', 'water', 'noise', 'bell', 'doors', 'kannel'])
  for (const { data } of pack.values()) assert.equal(new TextDecoder().decode(new Uint8Array(data, 4, 4)), 'ftyp')
})

test('a loop has more of itself on both sides than a decoder can shift', () => {
  for (const name of ['murmur', 'murmur2', 'engine', 'water', 'noise']) assert.ok(pack.get(name).loop[0] > 2112 / 32000)
})

test('the sounds stay inside their part of the download', () => assert.ok(file.byteLength < 700_000))
