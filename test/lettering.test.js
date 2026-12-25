import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshBuilder } from '../src/geo/MeshBuilder.js'
import { wallOf } from '../src/city/facade.js'
import { ROUNDED, SANS, SERIF, WIDE } from '../src/landmarks/parts/glyphs.js'
import { lettering, widthOf } from '../src/landmarks/parts/lettering.js'

const HOUSE = [[0, 0], [20, 0], [20, 10], [0, 10]]
const write = (text, options, side = 0) => {
  const [b, wall] = [new MeshBuilder(), wallOf(HOUSE, side)]
  const width = lettering(b, wall, text, { s: wall.length / 2, y: 3, height: 1, colour: [1, 1, 1], ...options })
  const points = Array.from({ length: b.position.length / 3 }, (_, i) => b.position.slice(i * 3, i * 3 + 3))
  return { b, wall, width, points }
}

test('every sign can be written', () => {
  for (const [text, font] of [['tartu kaubamaja', SANS], ['H&M', SANS], ['1.9', SANS], ['MAKSIMARKET', SANS], ['hotell', SANS], ['TARTU KOHVIK', SANS], ['TEATER VANEMUINE', SANS], ['PÜSSIROHUKELDER', SANS], ['HESBURGER', SANS], ['RESTORAN Hõlm', SANS], ['HOTELL LYDIA', SANS], ['HOTELL', SERIF], ['DORPAT', SERIF], ['HORTUS BOTANICUS A.D.1803', SERIF], ['kvartal', WIDE], ['TASKU', ROUNDED], ["women'secret", SANS], ['XS MÄNGUASJAD', SANS], ['MYFITNESS', SANS], ['C&C', SANS], ['Šokolaadisai', SANS], ['Mandli-šokolaadi croissant', SANS], ['jäälatte', SANS], ['dirty chai latte', SANS], ['flat white', SANS], ['V CAFÉ', SANS], ['SALON+', SANS]]) {
    const { b, points } = write(text, { font })
    assert.ok(b.index.length / 3 < 1500, `${text} has ${b.index.length / 3} triangles`)
    assert.ok([...points.flat(), ...b.normal].every(Number.isFinite), text)
  }
})

test('a text is read from left to right on every side of a house', () => {
  // The foot of an L is on the right of its stem.
  HOUSE.forEach((_, side) => {
    const { points, wall } = write('L', { sides: false }, side)
    const right = [wall.n[1], -wall.n[0]]
    const along = ([x, , z]) => x * right[0] + z * right[1]
    const top = points.filter((p) => p[1] > 3.9).map(along)
    const foot = points.filter((p) => p[1] < 3.1).map(along)
    assert.ok(Math.max(...foot) > Math.max(...top) + 0.2, `side ${side}`)
    assert.ok(Math.abs(Math.min(...foot) - Math.min(...top)) < 0.2, `side ${side}`)
  })
})

test('a text has the given height and width and stands in front of the wall', () => {
  const { points, width } = write('TARTU', { width: 8, d: 0.1, depth: 0.2 })
  assert.ok(Math.abs(width - 8) < 1e-9)
  const [xs, ys, zs] = [0, 1, 2].map((k) => points.map((p) => p[k]))
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 8) < 0.5)
  assert.ok(Math.min(...ys) > 2.85 && Math.max(...ys) < 4.15)
  assert.ok(Math.min(...zs) > -0.301 && Math.max(...zs) < -0.099)
  assert.ok(widthOf('TARTU') > widthOf('TAR'))
})

test('the stem of a letter keeps its width down to the curve', () => {
  const builder = new MeshBuilder()
  lettering(builder, wallOf([[10, 0], [0, 0]], 0), 'U', { s: 5, y: 0, height: 1, weight: 0.2, colour: [1, 1, 1], sides: false })
  const stem = builder.position.slice(0, 12).filter((_, i) => i % 3 === 0)
  const [top, foot] = [stem.slice(0, 2), stem.slice(2)].map(([a, b]) => Math.abs(a - b))
  assert.ok(Math.abs(top - 0.2) < 0.01 && Math.abs(foot - 0.2) < 0.03, `${top} and ${foot}`)
})
