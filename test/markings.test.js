import test from 'node:test'
import assert from 'node:assert/strict'
import { arrowParts } from '../src/city/markings/arrows.js'
import { ACROSS, CELL, CELLS, Markings, crossingStrokes, unpackMarkings } from '../src/city/markings/Markings.js'
import { addDeckMarks } from '../src/city/markings/deckMarks.js'
import { ARROW, CROSSINGS, LINES, TURN } from '../src/city/markings/sizes.js'
import { TILE } from '../src/tiles/grid.js'
import { freeRow, kindOf } from '../tools/town/markings/crossings.mjs'
import { bitsOf, withCars } from '../tools/town/markings/lanes.mjs'

const NOTHING = { lines: [], stops: [], crossings: [], arrows: [] }

test('a line of the file becomes strokes, and the bars go on after a bend', () => {
  const file = { ...NOTHING, lines: [[LINES.short.id, 0, 1000, 2000, 600, 0, 0, 600]] }
  assert.deepEqual(unpackMarkings(file), {
    ground: [
      { a: [10, 20], b: [16, 20], w0: 0.05, w1: 0.05, on: 1, period: 4, phase: 0 },
      { a: [16, 20], b: [16, 26], w0: 0.05, w1: 0.05, on: 1, period: 4, phase: 2 },
    ],
    decks: [],
  })
})

test('a double line has two strokes and only the bridge gets the strokes of a bridge', () => {
  const { ground, decks } = unpackMarkings({ ...NOTHING, lines: [[LINES.double.id, 1, 0, 0, 1000, 0]] })
  assert.equal(ground.length, 0)
  assert.deepEqual(decks.map(({ a, b }) => [a, b]), [[[0, -0.1], [10, -0.1]], [[0, 0.1], [10, 0.1]]])
})

test('a zebra begins and ends with a whole stripe between the kerbs', () => {
  const [stroke, ...rest] = crossingStrokes(0, 0, 0, 3.35, CROSSINGS.zebra)
  assert.equal(rest.length, 0)
  const length = Math.hypot(stroke.b[0] - stroke.a[0], stroke.b[1] - stroke.a[1])
  assert.ok(length <= 6.7)
  assert.ok(Math.abs((length - 0.5) % 1.2) < 1e-9 || Math.abs(((length - 0.5) % 1.2) - 1.2) < 1e-9)
  assert.equal(stroke.w0 * 2, 4)
  assert.deepEqual(crossingStrokes(0, 0, 0, 0.1, CROSSINGS.zebra), [])
})

test('each arrow is 5 m long and lies inside its lane', () => {
  for (let bits = 1; bits < 8; bits++) for (const [t0, d0, t1, d1, w0, w1] of arrowParts(bits)) {
    for (const [t, d, w] of [[t0, d0, w0], [t1, d1, w1]]) assert.ok(t >= 0 && t <= ARROW + 0.01 && Math.abs(d) <= 1.75, `${bits} ${t} ${d} ${w}`)
  }
})

test('the map of a tile has each stroke in the cells around it, and a tile without paint has no map', () => {
  const markings = new Markings({ ...NOTHING, stops: [[0, 0, 1000, 1000, 0, 300]] })
  const map = markings.map(0, 0)
  assert.equal(map.length % (ACROSS * 4), 0)
  const inCell = (x, z) => map[(Math.floor(z / CELL) * CELLS + Math.floor(x / CELL)) * 4 + 1]
  for (let z = 7; z <= 13; z += 0.5) assert.equal(inCell(10, z), 1, `at ${z}`)
  assert.equal(inCell(30, 30), 0)
  const first = map[(Math.floor(10 / CELL) * CELLS + Math.floor(10 / CELL)) * 4]
  assert.deepEqual([...map.slice(first * 4, first * 4 + 8)].map((v) => Math.round(v * 100) / 100), [10, 7, 10, 13, 0.2, 0, 0.2, 0])
  assert.equal(markings.map(3, 3), null)
})

test('a stroke across the border of two tiles is in the maps of both', () => {
  const markings = new Markings({ ...NOTHING, lines: [[LINES.solid.id, 0, (TILE - 5) * 100, 5000, 1000, 0]] })
  assert.ok(markings.map(0, 0) && markings.map(1, 0))
  assert.equal(markings.map(2, 0), null)
})

test('paint on a bridge lies just above it, and none joins two bridges', () => {
  const rings = []
  const ctx = { snow: { poly: (ring) => rings.push(ring) } }
  const stroke = { a: [0, 0], b: [8, 0], w0: 0.05, w1: 0.05, on: 1, period: 4, phase: 0 }
  addDeckMarks(ctx, stroke, { walk: (x) => 10 + x * 0.05 })
  assert.equal(rings.length, 2)
  for (const [x, y] of rings.flat()) assert.ok(y - (10 + x * 0.05) > 0.005 && y - (10 + x * 0.05) < 0.02)
  rings.length = 0
  addDeckMarks(ctx, { ...stroke, period: 0, on: 0 }, { walk: (x) => (x < 4.5 ? 10 : 15) })
  assert.equal(rings.length, 7)
  assert.ok(rings.every((ring) => new Set(ring.map((p) => p[1])).size === 1))
})

test('the tags of a crossing tell its marking', () => {
  const kinds = [{ crossing: 'marked' }, { crossing: 'traffic_signals' }, { crossing: 'traffic_signals', 'crossing:markings': 'no' }, { crossing: 'unmarked' }, { 'crossing:markings': 'dashes' }, { 'crossing:markings': 'dots' }, {}]
  assert.deepEqual(kinds.map(kindOf), ['zebra', 'zebra', null, null, 'strokes', 'squares', null])
})

test('a crossing keeps the free part of its row, and is left out when that is short or has a gap', () => {
  assert.deepEqual(freeRow(3, () => true), [-3, 3])
  const [from, to] = freeRow(3, (d) => d < 2)
  assert.ok(from === -3 && to > 1.7 && to < 2)
  assert.equal(freeRow(3, (d) => d < 0), null)
  assert.equal(freeRow(3, (d) => Math.abs(d) > 0.3), null)
})

test('arrows show the turns of the map and the ones that cars make', () => {
  assert.equal(bitsOf('through;slight_right'), TURN.ahead | TURN.right)
  assert.equal(bitsOf('none'), 0)
  assert.equal(withCars(['left', 'through'], 1, TURN.left | TURN.ahead), TURN.left | TURN.ahead)
  assert.equal(withCars(['through', 'slight_right'], 0, TURN.ahead), TURN.right)
})
