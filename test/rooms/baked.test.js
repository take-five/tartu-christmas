import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { ROOMS } from '../../src/rooms/list.js'
import { KIND } from '../../src/rooms/baked.js'
import { layOut, partsOf } from '../../tools/rooms/charts.mjs'
import { markOf, meshOf } from '../../tools/rooms/mesh.mjs'

const file = (path) => readFile(new URL(`../../${path}`, import.meta.url))

test('triangles that share corners are one part', () => {
  assert.deepEqual(partsOf(7, [0, 1, 2, 4, 5, 6, 2, 1, 3]), [[0, 1, 2, 3], [4, 5, 6]])
})

test('the parts of a light texture do not share texels', () => {
  const side = 64
  const flats = [[3, 1], [0.5, 4], [1, 1], [0.02, 2], [2, 2]].map(([w, h]) => [[0, 0], [w, 0], [w, h], [0, h]])
  const boxes = layOut(flats, side).uvs.map((uvs) => [0, 1].map((k) => [Math.min, Math.max].map((most) => most(...uvs.map((p) => p[k])) * side)))
  for (const [i, a] of boxes.entries()) {
    assert.ok(a.flat().every((v) => v >= 1 && v <= side - 1), `${a}`)
    // Two texels lie between the outer lines, because the page mixes each texel with the next one.
    for (const b of boxes.slice(i + 1)) assert.ok([0, 1].some((k) => a[k][0] >= b[k][1] + 2 || b[k][0] >= a[k][1] + 2), `${a} ${b}`)
  }
})

test('the computed light belongs to the present form of its room', async () => {
  const marks = JSON.parse(await file('tools/rooms/marks.json'))
  const baked = ROOMS.filter((room) => room.isBaked)
  assert.ok(baked.length)
  for (const room of baked) {
    const mesh = meshOf(room)
    assert.equal(markOf(room, mesh), marks[room.name], `${room.name} has changed. tools/rooms/README.md tells how to compute its light again`)
    const bytes = gunzipSync(await file(`public/rooms/${room.name}.bin.gz`))
    const corners = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2)
    assert.equal(corners.length / 4, mesh.position.length / 3)
    const kinds = new Set(corners.filter((_, i) => i % 4 === 3))
    assert.deepEqual([...kinds].sort((a, b) => a - b), Object.values(KIND).map((kind) => Math.round(kind * 65535)))
  }
})
