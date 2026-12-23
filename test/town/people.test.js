import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isMain, roadWidth } from '../../src/city/roads.js'
import { distanceToSegment } from '../../src/geo/polygon.js'
import { connect } from '../../src/people/network.js'
import { clearInCity } from '../../src/people/obstacles.js'
import { pack, unpack } from '../../src/people/pathFormat.js'
import { PathPool } from '../../src/people/paths.js'
import { rng } from '../../src/random.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { busynessOf, chunkOfLine, piecesOf, walkedLines } from '../../src/town/paths.js'
import { VIEWS } from '../../src/views.js'
import { readPaths } from './paths.js'
import { index, loadTown } from './town.js'

const city = loadTown(...index.chunks)
const { terrain } = city
const network = connect(index.chunks.flatMap(([cx, cz]) => readPaths(cx, cz, terrain)))
const clips = { walk: { row: 0, frames: 30, duration: 1, speed: 1.2 }, idle: { row: 31, frames: 60, duration: 2, speed: 0 } }
const cast = { choose: () => ({ character: { clips }, acts: { walk: 'walk', idle: 'idle', talk: 'idle' }, scale: 1 }) }

function around(x, z, seconds, check = () => {}) {
  const pool = new PathPool({ network, walk: terrain.walk, cast, random: rng(3) })
  for (let i = 0; i < seconds * 30; i++) {
    pool.update(1 / 30, { x, z }, () => true)
    check(pool.people)
  }
  return pool.people
}
const at = (name) => {
  const [x, , z] = VIEWS.find((v) => v.name === name).from
  return [x, z]
}

test('the stored paths belong to the present map, trees and landmarks', () => {
  const lines = walkedLines(city)
  const crowd = busynessOf(city, lines, JSON.parse(readFileSync(new URL('../../tools/town/places.json', import.meta.url))))
  const known = new Map()
  for (const key of ['0,-1', '-1,1', '0,2']) {
    const built = piecesOf(city, lines.filter((l) => chunkOfLine(l) === key), { crowd, known })
    const name = ({ crowd: c, left, right, line }) => [c, left, right, ...line[0].map((v) => v.toFixed(1))].join().replaceAll('-0.0', '0.0')
    const now = new Set(unpack(pack(built, terrain), terrain).map(name))
    const stored = readPaths(...key.split(',').map(Number), terrain)
    assert.deepEqual(stored.filter((p) => !now.has(name(p))).map((p) => p.line[0]), [], 'run node tools/build-paths.mjs')
    // Only short pieces without a connection are left out of the files.
    assert.ok(stored.length > built.length * 0.9, `${key}: ${stored.length} of ${built.length}`)
  }
})

test('people outside the centre stay out of houses, trees, stops and water, and on the ground', () => {
  for (const [x, z] of [at('Annelinn'), at('Karlova'), at('Pauluse kirik'), [-2485.7, 2442.5], at('Peetri kirik'), [1500, -300]]) {
    const [tx, tz] = tileOf(x, z)
    const colliders = [-2, -1, 0, 1, 2].flatMap((i) => [-2, -1, 0, 1, 2].flatMap((k) => buildTile(tx + i, tz + k, false, city).colliders))
    const clear = clearInCity(city, colliders, 0.12)
    const wrong = new Map()
    const people = around(x, z, 40, (list) => {
      for (const p of list) if (!clear(p.x, p.z, p.floor)) wrong.set(p, [p.x, p.z, p.floor].map((v) => v.toFixed(2)).join(' '))
    })
    assert.deepEqual([...wrong.values()], [])
    for (const p of people) assert.ok(Math.abs(p.y - terrain.walk(p.x, p.z, p.floor)) < 0.35)
  }
})

test('shops and blocks of flats have more people than quiet streets, and fields have almost none', () => {
  const [flats, quiet, field] = [at('Annelinn'), at('Karlova'), at('Eesti Rahva Muuseum')].map(([x, z]) => around(x, z, 0.4).length)
  assert.ok(flats > 50 && flats > 3 * quiet, `${flats} between flats, ${quiet} in a quiet street`)
  assert.ok(quiet >= 4 && field <= 8, `${quiet} in a quiet street, ${field} in a field`)
})

test('people cross main streets only on paths for people on foot', () => {
  const streets = [...city.town.chunks.values()].filter((c) => ['3,0', '3,1', '0,1', '-2,1'].includes(c.key)).flatMap((c) => c.roads.filter((r) => isMain(r) && !r.area && !r.tunnel && !r.bridge))
  const onStreet = network.edges.filter(({ kind }) => ['residential', 'service', 'unclassified', 'living_street'].includes(kind)).filter(({ line }) => line.some(([x, z]) => streets.some((r) => r.line.some((b, i) => i && distanceToSegment(x, z, r.line[i - 1], b) < roadWidth(r) / 2 - 0.6))))
  assert.deepEqual(onStreet.map((e) => e.line[0]), [])
})

test('the paths of two files join at their border', () => {
  const border = network.edges.filter(({ line }) => line.some(([x]) => Math.abs(x - 2304) < 0.06) && line.some(([, z]) => z > 0 && z < 1536))
  const joined = border.filter((e) => [[e.a, e.line[0]], [e.b, e.line.at(-1)]].some(([node, [x]]) => Math.abs(x - 2304) < 0.06 && network.exits(node).length > 1))
  assert.ok(border.length > 20 && joined.length > border.length * 0.9, `${joined.length} of ${border.length}`)
})

test('a path goes over Kuradisild from end to end', () => {
  const { edges } = connect([-1, 0].flatMap((cx) => [-1, 0].flatMap((cz) => readPaths(cx, cz, terrain))))
  const deck = edges.filter(({ line }) => line.some(([x, z]) => Math.hypot(x + 396.2, z - 123.2) < 0.5) && line.some(([x, z]) => Math.hypot(x + 374.9, z - 134.7) < 0.5))
  assert.equal(deck.length, 1)
})
