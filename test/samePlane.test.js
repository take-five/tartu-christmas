import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBuilder, wallFrame } from '../src/geo/MeshBuilder.js'
import { areaOf, samePlane } from './support/samePlane.js'

const [RED, BLUE] = [[1, 0, 0], [0, 0, 1]]
const wall = wallFrame([0, 0], [1, 0], [0, 1])
const face = (builder, s0, s1, d, colour) => builder.poly([wall.at(s0, 0, d), wall.at(s1, 0, d), wall.at(s1, 2, d), wall.at(s0, 2, d)], [0, 0, 1], colour)
const scan = (build, options) => {
  const [paint, plaster] = [new MeshBuilder(), new MeshBuilder({ surfaces: true })]
  build(paint, plaster)
  return samePlane({ paint: paint.arrays(), plaster: plaster.arrays() }, options)
}

test('two colours that overlap in one plane are found with their common area', () => {
  const pairs = scan((paint) => {
    face(paint, 0, 2, 0, RED)
    face(paint, 1, 4, 0, BLUE)
  })
  assert.ok(Math.abs(areaOf(pairs) - 2) < 1e-6, `${areaOf(pairs)}`)
  assert.ok(pairs.every(({ gap, a, b }) => gap === 0 && a.name === 'paint' && b.name === 'paint'))
})

test('two materials and two wall surfaces of one colour also count', () => {
  assert.ok(areaOf(scan((paint, plaster) => { face(paint, 0, 2, 0, RED); face(plaster, 0, 2, 0.002, RED) })) > 3.9)
  assert.ok(areaOf(scan((paint, plaster) => { face(plaster, 0, 2, 0, RED); plaster.surface = 1; face(plaster, 0, 2, 0, RED) })) > 3.9)
})

test('surfaces with one look, with a gap, or side by side are not found', () => {
  assert.deepEqual(scan((paint) => { face(paint, 0, 2, 0, RED); face(paint, 0, 2, 0, RED) }), [])
  assert.deepEqual(scan((paint) => { face(paint, 0, 2, 0, RED); face(paint, 0, 2, 0.008, BLUE) }), [])
  assert.deepEqual(scan((paint) => { face(paint, 0, 2, 0, RED); face(paint, 2, 4, 0, BLUE) }), [])
})

test('an overlap that something else covers is not found', () => {
  const pair = (paint) => {
    face(paint, 0, 2, 0, RED)
    face(paint, 0, 2, 0, BLUE)
  }
  const boxed = (paint) => {
    pair(paint)
    paint.box(wall, -0.1, 2.1, -0.1, 2.1, -0.5, 0.05, RED)
  }
  assert.equal(scan(boxed).length, 0)
  assert.ok(scan(boxed, { hidden: true }).length > 0)
})

test('a wall inside a hollow house is hidden, and the same wall in a yard is not', () => {
  const inner = (paint) => {
    face(paint, 0, 2, 0, RED)
    face(paint, 0, 2, 0, BLUE)
    paint.poly([[-50, 0, -50], [50, 0, -50], [50, 0, 50], [-50, 0, 50]], [0, 1, 0], RED)
  }
  assert.ok(scan(inner).length > 0)
  assert.equal(scan((paint) => { inner(paint); paint.box(wall, -5, 7, 0, 5, -5, 5, RED, { back: true }) }).length, 0)
})
