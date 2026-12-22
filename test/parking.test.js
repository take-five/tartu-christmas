import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { groundMesh } from '../src/city/groundMesh.js'
import { hasVehicles, roadWidth } from '../src/city/roads.js'
import { distanceToSegment } from '../src/geo/polygon.js'
import { clearInCity } from '../src/people/obstacles.js'
import { buildTile, createContext } from '../src/tiles/buildTile.js'
import { addCarPark } from '../src/parking/addCarPark.js'
import { keyOf, tileOf } from '../src/tiles/grid.js'
import { loadCity } from './centre.js'
import { go, walkerIn } from './support/walk.js'

const city = loadCity()
const { ground, walk, surface } = city.terrain
const walker = walkerIn(city)
const at = (ramp, s, d = 0) => {
  const { x, z } = ramp.at(s, d)
  return [x, z]
}
const build = (entrance, near = true) => {
  const ctx = createContext({ merged: !near })
  addCarPark(ctx, entrance, near)
  return ctx
}

/** Heights of all triangles of a mesh above or below a place. */
function heightsAt({ position, index }, x, z) {
  const found = []
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => position.slice(index[i + k] * 3, index[i + k] * 3 + 3))
    const size = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])
    if (Math.abs(size) < 1e-9) continue
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / size
    const v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / size
    if (u >= 0 && v >= 0 && u + v <= 1) found.push(a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]))
  }
  return found
}

test('both car parks replace the ramp and the tunnel of the map', () => {
  assert.deepEqual(city.carParks.map((c) => c.id), ['kvartal', 'kaubamaja'])
  assert.equal(city.roads.filter((r) => r.ramp).length, 2)
  for (const { foot } of city.carParks) assert.ok(!city.roads.some((r) => r.tunnel && Math.hypot(r.line[0][0] - foot[0], r.line[0][1] - foot[1]) < 1))
})

for (const entrance of city.carParks) {
  const { id, ramp } = entrance
  const { mouth, length, half } = ramp

  test(`${id}: the player walks down to the door and up again`, () => {
    const w = walker(...at(ramp, -1))
    const way = Array.from({ length: Math.floor(length) }, (_, s) => s).filter((s) => s % 4 === 0)
    for (const s of way) assert.equal(go(w, ...at(ramp, s), 15), true, `down to ${s}`)
    // The door is closed.
    assert.equal(go(w, ...at(ramp, length + 1), 5), false)
    const { s } = ramp.project(w.x, w.z)
    assert.ok(s > length - 0.8 && s < length, `stopped at ${s} of ${length}`)
    assert.ok(Math.abs(w.floor - ramp.at(length).floor) < 0.1)
    for (const s of way.toReversed()) assert.equal(go(w, ...at(ramp, s), 15), true, `up to ${s}`)
    assert.ok(w.floor > ramp.at(0).floor - 0.05)
  })

  test(`${id}: the walls stop the player on both sides`, () => {
    for (const side of [-1, 1]) for (const s of [mouth / 2, mouth - 2, mouth + 3]) {
      const inside = walker(...at(ramp, s))
      if (s > mouth) Object.assign(inside, { floor: ramp.at(s).floor })
      go(inside, ...at(ramp, s, side * 6), 5)
      assert.ok(Math.abs(ramp.project(inside.x, inside.z).d) < half, `from inside at ${s}`)
    }
    for (const side of [-1, 1]) {
      const outside = walker(...at(ramp, mouth - 2, side * 4))
      go(outside, ...at(ramp, mouth - 2), 5)
      assert.ok(Math.abs(ramp.project(outside.x, outside.z).d) > half, 'from the pavement')
      assert.ok(outside.floor > ramp.at(mouth).floor + 1.5)
    }
  })

  test(`${id}: people walk over the tunnel and do not fall from its front`, () => {
    const [from, to] = [at(ramp, mouth + 3, -5), at(ramp, mouth + 3, 5)]
    const over = walker(...from)
    assert.equal(go(over, ...to, 15), true)
    assert.ok(over.floor > ramp.at(mouth).floor + 1.8)
    const edge = walker(...at(ramp, mouth + 3))
    go(edge, ...at(ramp, mouth - 3), 5)
    assert.ok(ramp.project(edge.x, edge.z).s > mouth && edge.floor > ramp.at(mouth).floor + 1.8)
  })

  test(`${id}: no snowy ground lies in the ramp, and its floor has no snow`, () => {
    for (const step of [2, 8]) {
      const meshes = new Map()
      const { snow } = build(entrance).builders
      for (let s = 0.3; s < mouth - 0.2; s += 0.7) for (const d of [-half + 0.1, 0, half - 0.1]) {
        const [x, z] = at(ramp, s, d)
        const key = keyOf(...tileOf(x, z))
        if (!meshes.has(key)) meshes.set(key, groundMesh(city.terrain, ...tileOf(x, z), step))
        assert.deepEqual(heightsAt(meshes.get(key), x, z), [], `ground at ${s}, ${d}`)
        assert.deepEqual(heightsAt(snow, x, z), [], `snow at ${s}, ${d}`)
      }
      // The ground goes on beside the walls and above the tunnel.
      for (const [s, d] of [[mouth / 2, half + 1], [mouth / 2, -half - 1], [mouth + 2, 0]]) {
        const [x, z] = at(ramp, s, d)
        const found = heightsAt(groundMesh(city.terrain, ...tileOf(x, z), step), x, z)
        assert.ok(found.length && Math.abs(found[0] - surface(x, z)) < 0.25, `ground beside at ${s}, ${d}`)
      }
    }
  })

  test(`${id}: the opening is free for a car and has a closed door behind it`, () => {
    const { builders } = build(entrance)
    const solid = Object.entries(builders).filter(([name]) => name !== 'window')
    const ray = (d, y) => {
      const [a, b] = [ramp.at(mouth - 1, d), ramp.at(length + 0.5, d)]
      const way = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize()
      const start = new THREE.Vector3(a.x, ramp.at(mouth).floor + y, a.z)
      const hits = solid.flatMap(([, b]) => {
        const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
        return new THREE.Raycaster(start, way).intersectObject(mesh).map((h) => h.distance)
      })
      return Math.min(...hits)
    }
    for (const d of [-1.5, 0, 1.5]) for (const y of [0.3, 1, 1.9]) {
      const hit = ray(d, y)
      assert.ok(hit > length - mouth && hit < length - mouth + 2, `${hit} m at ${d}, ${y}`)
    }
    assert.ok(ray(0, ramp.clear + 0.1) < 1.1, 'a wall above the opening')
  })

  test(`${id}: walls stand up to the ground beside them, and a car has 3 m`, () => {
    const free = clearInCity(city, build(entrance).colliders, 1.5)
    for (let s = 1; s < length - 2; s += 0.5) assert.ok(free(...at(ramp, s), ramp.at(s).floor), `3 m at ${s}`)
    for (const side of [-1, 1]) for (let s = 0.5; s < mouth; s += 0.5) {
      const [x, z] = at(ramp, s, side * (half + 0.35))
      assert.ok(surface(x, z) < ramp.at(s, side).land + 0.18, `ground over the wall at ${s}`)
    }
  })

  test(`${id}: the ramp is not steeper than 12 percent and the ground beside it has no steps`, () => {
    for (let s = 0; s < length - 1; s += 0.5) assert.ok(ramp.at(s).floor - ramp.at(s + 1).floor < 0.12)
    for (const side of [-1, 1]) for (let s = 0; s < length; s += 1) for (let d = half + 0.8; d < 6; d += 0.5) {
      const [a, b] = [at(ramp, s, side * d), at(ramp, s, side * (d + 0.5))]
      assert.ok(Math.abs(surface(...a) - surface(...b)) < 0.3, `step at ${s}, ${side * d}`)
    }
  })

  test(`${id}: the walls do not stand in a street`, () => {
    const streets = city.roads.filter((r) => hasVehicles(r) && !r.ramp && !r.tunnel && !r.area)
    for (const side of [-1, 1]) for (let s = 0; s < mouth; s += 0.5) {
      const p = at(ramp, s, side * (half + 0.35))
      const hit = streets.find((r) => r.line.some((q, i) => i && distanceToSegment(...p, r.line[i - 1], q) < roadWidth(r) / 2))
      assert.ok(!hit, `${hit?.name} at ${s}, side ${side}`)
    }
  })

  test(`${id}: near and far have the same lights and obstacles within the budget`, () => {
    const [near, far] = [true, false].map((n) => build(entrance, n))
    assert.deepEqual(far.field.lights, near.field.lights)
    assert.deepEqual(far.colliders, near.colliders)
    const size = ({ builders }) => Object.values(builders).reduce((sum, b) => sum + b.index.length / 3, 0)
    assert.ok(size(near) < 15000 && size(far) < 2000, `${size(near)} and ${size(far)}`)
    assert.ok(Object.values(near.builders).filter((b) => b.index.length).length <= 6)
    assert.ok(Object.values(near.builders).flatMap((b) => [...b.position, ...b.normal, ...b.color]).every(Number.isFinite))
  })
}

test('people do not walk down the ramps, and the footway beside the Kvartal ramp is open', async () => {
  const { cityPaths } = await import('../src/city/paths.js')
  const [x, z] = [tileOf(410, 310), tileOf(340, 255)]
  const colliders = [x, z].flatMap(([tx, tz]) => [-1, 0].flatMap((k) => buildTile(tx, tz + k, false, city).colliders))
  const paths = cityPaths(city, colliders)
  for (const { ramp } of city.carParks) for (const { line } of paths) for (const p of line) assert.ok(!(ramp.covers(...p) && !ramp.isBelowGround(...p)), `a path at ${p}`)
  assert.ok(paths.some(({ line }) => line.some(([a, b]) => Math.hypot(a - 407.4, b - 313.1) < 0.1) && line.some(([a, b]) => Math.hypot(a - 410.4, b - 317.9) < 0.1)))
  assert.ok(walk(410.4, 317.9, -4) > -5 && ground(414.1, 315.7) < -6.5)
})
