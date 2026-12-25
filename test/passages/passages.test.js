import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { area, inside, offset, simplify } from '../../src/geo/polygon.js'
import { placeArcade } from '../../src/passages/arcade.js'
import { endsOf, solidParts } from '../../src/passages/cut.js'
import { PASSAGES } from '../../src/passages/list.js'
import { measuredPassages } from '../../src/passages/passages.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { chunkOf } from '../../src/town/Chunk.js'
import { blocksOn } from '../../tools/ways/follow.mjs'
import { createWorld } from '../../tools/ways/world.mjs'
import { index, loadTown } from '../town/town.js'

/** The middle line of an arcade, which ends before the arcade, because one end can be closed. */
function lineOf({ wall: [a, b], depth }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const dir = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const at = (s) => [a[0] + dir[0] * s - (dir[1] * depth) / 2, a[1] + dir[1] * s + (dir[0] * depth) / 2]
  return [at(1.7), at(length - 1.7)]
}

const all = Object.entries(PASSAGES).flatMap(([id, list]) => list.map((passage) => ({ id: Number(id), ...(passage.wall && { line: lineOf(passage), width: passage.depth }), ...passage })))
const wanted = new Set(all.flatMap(({ line }) => line.map((p) => String(chunkOf(...p)))))
const city = loadTown(...index.chunks.filter((chunk) => wanted.has(String(chunk))))
const middle = ({ line: [a, b] }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
const houseOf = (passage) => city.buildingLookup.at(...middle(passage)).find((b) => b.id === passage.id)

test('a passage cuts a house into two solid parts', () => {
  const ring = [[0, 0], [10, 0], [10, 6], [0, 6]]
  const passage = { line: [[4, 0], [4, 6]], width: 2 }
  const parts = solidParts(ring, [passage])
  assert.deepEqual(parts.map(area).sort((a, b) => a - b), [18, 30])
  assert.deepEqual(endsOf(ring, passage).map((e) => e.i), [0, 2])
})

test('a line that ends in a house is no passage', () => {
  const ring = [[0, 0], [10, 0], [10, 6], [0, 6]]
  assert.deepEqual(solidParts(ring, [{ line: [[4, 0], [4, 3]], width: 2 }]), [ring])
})

test('an arcade along a whole wall is open at both ends and between its columns', () => {
  const ring = [[0, 0], [10, 0], [10, 6], [0, 6]]
  const arcade = { wall: [[0, 0], [10, 0]], depth: 2 }
  const [house, ...columns] = solidParts(ring, [arcade])
  assert.deepEqual(house, [[0, 2], [10, 2], [10, 6], [0, 6]])
  assert.equal(columns.length, 3)
  assert.ok(columns.every((c) => Math.abs(area(c) - 0.45 ** 2) < 1e-9))
  const { gaps } = placeArcade(ring, arcade)
  assert.deepEqual(gaps.map((g) => g.i), [0, 0, 3, 1])
})

test('an arcade that ends in the middle of a wall has a wall there', () => {
  const ring = [[0, 0], [10, 0], [10, 6], [0, 6]]
  const [house, ...columns] = solidParts(ring, [{ wall: [[0, 0], [6, 0]], depth: 2 }])
  assert.equal(area(house), 60 - 12)
  assert.equal(columns.length, 1)
  assert.ok(inside(house, 7, 1) && !inside(house, 5, 1))
})

test('every passage goes through its house and is high enough for a person', () => {
  for (const passage of all) {
    const house = houseOf(passage)
    assert.ok(house?.solid, `house ${passage.id}`)
    const ring = offset(simplify(house.ring, 0.15), house.step ?? 0)
    const [found] = measuredPassages([passage], ring, city.terrain.ground, () => Infinity)
    assert.ok(found, `ends of ${passage.id}`)
    const outline = simplify(house.ring)
    const solid = house.solid.reduce((sum, part) => sum + area(part), 0)
    const [x, z] = middle(passage)
    assert.ok(!house.solid.some((part) => inside(part, x, z)), `middle of ${passage.id}`)
    assert.ok(house.solid.every((part) => area(part) > 0) && solid > area(outline) * 0.4 && solid < area(outline) - 5, `parts of ${passage.id}`)
  }
})

test('the player walks through every passage from both sides', () => {
  const { walker } = createWorld(city)
  for (const { id, line: [a, b], width } of all) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const beyond = (p, k) => [p[0] + (((b[0] - a[0]) / length) * k), p[1] + ((b[1] - a[1]) / length) * k]
    const line = [beyond(a, -1.5), beyond(b, 1.5)]
    for (const way of [line, line.toReversed()]) assert.deepEqual(blocksOn(walker, { line: way }, width / 2), [], `house ${id}`)
  }
})

test('the walls beside a passage stop the player', () => {
  const { walker } = createWorld(city)
  const [passage] = all
  const [x, z] = middle(passage)
  const { line: [a, b], width } = passage
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const side = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length]
  Object.assign(walker, { x, z, floor: city.terrain.ground(x, z) })
  for (let i = 0; i < 50; i++) walker.move(side[0] * 0.1, side[1] * 0.1)
  assert.ok(Math.abs(Math.hypot(walker.x - x, walker.z - z) - (width / 2 - 0.35)) < 0.05)
})

test('nothing is drawn across a passage at the height of a head', () => {
  const ray = new THREE.Raycaster()
  const closed = []
  for (const passage of all) {
    const { ring } = houseOf(passage)
    // A house is drawn with the tile of its middle.
    const place = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
    for (const [near, plain] of [[true, false], [false, false], [false, true]]) {
      const { parts } = buildTile(...tileOf(...place), near, city, plain)
      const [a, b] = passage.line.map(([x, z]) => new THREE.Vector3(x, city.terrain.ground(x, z) + 1.6, z))
      const dir = b.clone().sub(a).normalize()
      ray.set(a.clone().addScaledVector(dir, -1), dir)
      ray.far = a.distanceTo(b) + 2
      for (const [name, { arrays }] of Object.entries(parts)) {
        if (!arrays?.index) continue
        const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(arrays.position), 3)).setIndex([...arrays.index])
        const hits = ray.intersectObject(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })))
        if (hits.length) closed.push(`${name} in house ${passage.id}, near: ${near}, plain: ${plain}, after ${hits.map((h) => h.distance.toFixed(1))} m`)
      }
    }
  }
  assert.deepEqual(closed, [])
})
