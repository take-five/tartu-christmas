import test from 'node:test'
import assert from 'node:assert/strict'
import { DataUtils } from 'three'
import { packed } from '../../src/tiles/pack.js'

const corners = (count) => ({ position: new Float32Array(count * 3) })
const signed = (bits) => (bits > 511 ? bits - 1024 : bits) / 511
const unpackNormal = (v) => [signed(v & 1023), signed((v >>> 10) & 1023), signed((v >>> 20) & 1023)]

test('a packed normal has almost the same direction', () => {
  const normals = [[0, 1, 0], [-1, 0, 0], [0, 0, -1], [0.6, 0, -0.8], [-0.267261, 0.534522, 0.801784]]
  const { normal } = packed('plaster', { ...corners(5), normal: new Float32Array(normals.flat()) })
  assert.equal(normal.byteLength, 5 * 4)
  normals.forEach((n, i) => unpackNormal(normal[i]).forEach((v, k) => assert.ok(Math.abs(v - n[k]) <= 0.5 / 511 + 1e-6, `${v} ${n[k]}`)))
  assert.deepEqual(unpackNormal(normal[0]), [0, 1, 0])
})

test('a colour keeps the light of a lamp above 1', () => {
  const { color } = packed('plaster', { ...corners(2), color: new Float32Array([7, 4.1, 1.7, 0.5, 0.5, 0]) })
  const got = Array.from(color, DataUtils.fromHalfFloat)
  ;[7, 4.1, 1.7, 0, 0.5, 0.5, 0, 0].forEach((v, i) => assert.ok(Math.abs(got[i] - v) <= v / 1000, `${got[i]} ${v}`))
})

test('a mesh has small indices only when they can name all of its corners', () => {
  const index = new Uint32Array([0, 1, 2])
  assert.deepEqual(packed('plaster', { ...corners(65535), index }).index, new Uint16Array([0, 1, 2]))
  assert.equal(packed('plaster', { ...corners(65536), index }).index, index)
})

test('the water on a wall is beside its colour, and the layer with the seed stays exact', () => {
  const { color, surf } = packed('plaster', { ...corners(2), color: new Float32Array(6), surf: new Float32Array([4.7123, 0.25, 1.05, 1]) })
  assert.deepEqual(surf, new Float32Array([4.7123, 1.05]))
  assert.deepEqual([color[3], color[7]].map(DataUtils.fromHalfFloat), [0.25, 1])
})

test('places and other numbers stay exact', () => {
  const arrays = { ...corners(3), uv: new Float32Array(6), win: new Float32Array(12) }
  assert.deepEqual(packed('plaster', arrays), arrays)
})

test('only a mesh whose material reads texture coordinates has them', () => {
  const arrays = { ...corners(3), uv: new Float32Array(6) }
  assert.ok(packed('wood', arrays).uv)
  assert.deepEqual(Object.keys(packed('snow', arrays)), ['position'])
})
