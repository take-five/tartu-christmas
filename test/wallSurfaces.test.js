import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LAYERS, SURFACE, surfaceValue } from '../src/city/wallSurfaces.js'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'

test('the strips are packed in the order that the shader reads', () => {
  const tool = readFileSync(new URL('../tools/build-walls.py', import.meta.url), 'utf8')
  const packed = [...tool.matchAll(/^ {4}\('(\w+)'/gm)].map((m) => m[1])
  assert.deepEqual(LAYERS.map((l) => l.source), packed)
})

test('the surface number survives a 32-bit float for every seed', () => {
  for (const id of Object.values(SURFACE)) {
    for (const seed of [0, 0.3, 0.999]) assert.equal(Math.floor(Math.fround(surfaceValue(id, seed))), id)
  }
})

test('each vertex has the surface and the stain of its polygon', () => {
  const builder = new MeshBuilder({ surfaces: true })
  const square = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]
  builder.poly(square, [0, 0, 1], [1, 1, 1])
  builder.surface = 4.5
  builder.poly(square, [0, 0, 1], [1, 1, 1], undefined, [0, 0, 1, 1])
  assert.deepEqual([...builder.arrays().surf], [0, 0, 0, 0, 0, 0, 0, 0, 4.5, 0, 4.5, 0, 4.5, 1, 4.5, 1])
})
