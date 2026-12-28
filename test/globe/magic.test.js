import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MeshBuilder } from '../../src/geo/MeshBuilder.js'
import { Bend, split } from '../../src/globe/magic/bend.js'
import { layBlanket } from '../../src/globe/magic/blanket.js'
import { createContext, buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { globe } from './globe.js'

const flat = () => 0
const deck = { ring: [[0, 0], [10, 0], [10, 5], [0, 5]] }

test('the bend leaves the ground floor and the bridges straight, and is equal where two houses touch', () => {
  const bend = new Bend([deck], flat)
  assert.deepEqual(bend.at(200, 3.5, 40), [0, 0, 0])
  assert.deepEqual(bend.at(5, 12, 2).map(Math.abs), [0, 0, 0])
  let most = 0
  for (let x = 100; x < 300; x += 5) for (let z = 0; z < 200; z += 5) {
    const [a, b] = [bend.at(x, 14, z), bend.at(x + 0.01, 14, z)]
    a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.005))
    most = Math.max(most, Math.hypot(a[0], a[2]))
  }
  assert.ok(most > 0.5 && most < 1.3, `${most}`)
})

test('a calm building takes only its share of the bend, and the two ends of a long wall lean almost the same way', () => {
  const [free, calm] = [new Bend([], flat), new Bend([], flat, [{ ring: deck.ring, share: 0.3 }])]
  const [a, b] = [free.at(5, 14, 2), calm.at(5, 14, 2)]
  a.forEach((v, i) => assert.ok(Math.abs(b[i] - v * 0.3) < 1e-9))
  for (let x = 100; x < 400; x += 5) for (let z = 0; z < 300; z += 5) {
    const [p, q] = [free.at(x, 14, z), free.at(x + 20, 14, z)]
    assert.ok(Math.hypot(p[0] - q[0], p[2] - q[2]) < 0.8, `the two ends of a wall at ${x}, ${z} lean apart`)
  }
})

test('a split wall has no long edge above the ground floor, keeps its area, and keeps the triangles of a statue', () => {
  const b = new MeshBuilder()
  b.poly([[0, 0, 0], [20, 0, 0], [20, 12, 0], [0, 12, 0]], [0, 0, 1], [1, 1, 1])
  const span = [b.index.length, 3]
  b.poly([[50, 0, 0], [51, 0, 0], [50, 1, 0]], [0, 0, 1], [1, 1, 1])
  split(b, (x, y) => y > 4, { spans: [span] })
  const corner = (i) => b.position.slice(b.index[i] * 3, b.index[i] * 3 + 3)
  let area = 0
  for (let i = 0; i < b.index.length; i += 3) {
    const [p, q, r] = [corner(i), corner(i + 1), corner(i + 2)]
    area += ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / 2
    for (const [s, t] of [[p, q], [q, r], [r, p]]) if (Math.max(s[1], t[1]) > 4) assert.ok(Math.hypot(s[0] - t[0], s[1] - t[1]) <= 6)
  }
  assert.ok(Math.abs(area - 240.5) < 1e-6)
  assert.deepEqual([span[1], corner(span[0])], [3, [50, 0, 0]])
})

test('the snow lies above a roof, hangs over its edge on all sides, and faces up', () => {
  const [roof, snow] = [new MeshBuilder(), new MeshBuilder()]
  roof.poly([[0, 5, 0], [8, 5, 0], [8, 5, 6], [0, 5, 6]], [0, 1, 0], [1, 1, 1])
  const lines = layBlanket(roof, snow)
  assert.equal(lines.length, 4)
  const xs = snow.position.filter((_, i) => i % 3 === 0)
  const zs = snow.position.filter((_, i) => i % 3 === 2)
  assert.ok(Math.min(...xs) < -0.15 && Math.max(...xs) > 8.15 && Math.min(...zs) < -0.15 && Math.max(...zs) > 6.15)
  for (let i = 0; i < snow.index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => snow.position.slice(snow.index[i + k] * 3, snow.index[i + k] * 3 + 3))
    const cross = [0, 1, 2].map((k) => { const [l, m] = [(k + 1) % 3, (k + 2) % 3]; return (b[l] - a[l]) * (c[m] - a[m]) - (b[m] - a[m]) * (c[l] - a[l]) })
    if (Math.hypot(...cross) < 1e-4) continue
    const n = snow.normal.slice(snow.index[i] * 3, snow.index[i] * 3 + 3)
    assert.ok(cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2] > 0, `triangle ${i / 3}`)
  }
})

test('a tile of the square has thick snow, the same obstacles near and far, and finite numbers', () => {
  const city = globe()
  const [tx, tz] = tileOf(60, -30)
  const [near, far] = [true, false].map((n) => buildTile(tx, tz, n, city))
  assert.deepEqual(near.colliders.length, far.colliders.length)
  for (const { parts } of [near, far]) for (const [name, { arrays }] of Object.entries(parts)) assert.ok(arrays.position.every(Number.isFinite), name)
  const size = (tile) => Object.values(tile.parts).reduce((sum, { arrays }) => sum + (arrays.index?.length ?? 0) / 3, 0)
  assert.ok(size(near) < 900_000, `${size(near)}`)
  assert.ok(size(far) < 160_000, `${size(far)}`)
})

test('snow on a ledge has half of the edge triangles from afar, and still reaches over the ledge', () => {
  const lay = (near) => {
    const [ledge, snow] = [new MeshBuilder(), new MeshBuilder()]
    ledge.poly([[0, 5, 0], [1, 5, 0], [1, 5, 0.2], [0, 5, 0.2]], [0, 1, 0], [1, 1, 1])
    layBlanket(ledge, snow, { near })
    // Two triangles are the top.
    return { edge: snow.index.length / 3 - 2, out: Math.min(...snow.position.filter((_, i) => i % 3 === 2)) }
  }
  const [near, far] = [lay(true), lay(false)]
  assert.equal(far.edge * 2, near.edge)
  assert.ok(far.out < -0.02, `${far.out}`)
})
