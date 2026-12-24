import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { groundMesh } from '../src/city/groundMesh.js'
import { SLAB, surfaceLayers } from '../src/city/surfaces.js'
import { distanceToSegment, inside } from '../src/geo/polygon.js'
import { buildTile } from '../src/tiles/buildTile.js'
import { TILE, keyOf, tileOf } from '../src/tiles/grid.js'
import { loadCity } from './centre.js'

globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const { Walker } = await import('../src/player/Walker.js')
const city = loadCity()
const { terrain } = city
const { ground, bed, walk, water, level, banks } = terrain
const river = city.water.find((w) => w.kind === 'river').ring

/** Places every metre along the edge of each quay, inside the area of the game. */
function* edges(step = 1) {
  for (const { quay, line } of banks.lines) for (let s = 0.2; s < line.length; s += step) {
    const p = line.at(s)
    if (inside(city.area, p.x, p.z)) yield { quay, line, s, ...p, name: `${quay.id} at ${s.toFixed(0)} m (${p.x.toFixed(0)}, ${p.z.toFixed(0)})` }
  }
}
const beside = ({ x, z, land }, d) => [x + land[0] * d, z + land[1] * d]

const tiles = new Map()
const tileAt = (tx, tz, near) => {
  const key = `${keyOf(tx, tz)}|${near}`
  if (!tiles.has(key)) tiles.set(key, buildTile(tx, tz, near, city))
  return tiles.get(key)
}
const world = {
  city,
  isOpen: () => true,
  collidersAround: (x, z) => {
    const [tx, tz] = tileOf(x, z)
    return [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => tileAt(tx + i, tz + k, false).colliders))
  },
}
const walker = (x, z, floor = ground(x, z)) => {
  const w = new Walker(new THREE.PerspectiveCamera(), { addEventListener() {} }, world)
  w.show({ from: [x, floor + 1.68, z], to: [x + 1, floor, z] })
  return w
}
function go(w, x, z, seconds = 60, each = () => {}) {
  w.held.add('KeyW')
  for (let t = 0; t < seconds * 60; t++) {
    if (Math.hypot(x - w.x, z - w.z) < 0.6) return true
    w.yaw = Math.atan2(w.x - x, w.z - z)
    w.update(1 / 60)
    each()
  }
  return false
}

test('every quay lies on the shoreline of the map', () => {
  const away = (x, z) => Math.min(...river.map((a, i) => {
    const b = river[(i + 1) % river.length]
    const k = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2
    const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / k))
    return Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t)
  }))
  for (const { x, z, name } of edges()) assert.ok(away(x, z) < 2, `${name}: ${away(x, z)}`)
})

test('the promenade is level up to the wall, and the river begins right behind it', () => {
  for (const place of edges()) {
    const [near, middle, outside] = [0.1, 1.3, -0.1].map((d) => beside(place, d))
    assert.ok(Math.abs(ground(...near) - place.top) < 0.25, `${place.name}: ${ground(...near)}, expected ${place.top}`)
    assert.ok(Math.abs(ground(...middle) - place.top) < 0.3, `${place.name}, inside: ${ground(...middle)}`)
    assert.equal(water(...near), false, place.name)
    assert.equal(ground(...outside), level, place.name)
    assert.ok(bed(...outside) < level, place.name)
  }
})

test('natural banks keep their form', () => {
  const plain = loadCity({ quays: false }).terrain
  for (const [x, z] of [[212, -240], [560, 30], [110, -400], [20, -580], [185, -440]]) {
    for (let i = -8; i <= 8; i += 2) for (let k = -8; k <= 8; k += 2) assert.equal(bed(x + i, z + k), plain.bed(x + i, z + k))
  }
})

/** Height of a mesh at a place, or null where it has no triangle. */
function sampler({ position, index }) {
  const cells = new Map()
  for (let t = 0; t < index.length; t += 3) {
    const p = [0, 1, 2].map((k) => position.subarray(index[t + k] * 3, index[t + k] * 3 + 3))
    const [xs, zs] = [p.map((q) => q[0]), p.map((q) => q[2])]
    for (let i = Math.floor(Math.min(...xs) / 2); i <= Math.max(...xs) / 2; i++) for (let k = Math.floor(Math.min(...zs) / 2); k <= Math.max(...zs) / 2; k++) {
      const key = `${i}|${k}`
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key).push(p)
    }
  }
  return (x, z) => {
    let top = null
    for (const [a, b, c] of cells.get(`${Math.floor(x / 2)}|${Math.floor(z / 2)}`) ?? []) {
      const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
      if (Math.abs(det) < 1e-9) continue
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det
      const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det
      if (u < -1e-4 || v < -1e-4 || u + v > 1 + 1e-4) continue
      top = Math.max(top ?? -Infinity, u * a[1] + v * b[1] + (1 - u - v) * c[1])
    }
    return top
  }
}

test('the ground mesh ends at the wall, near and far', () => {
  for (const step of [2, 8]) {
    const meshes = new Map()
    for (const place of edges(1.3)) {
      const meshAt = ([x, z]) => {
        const key = keyOf(...tileOf(x, z))
        if (!meshes.has(key)) meshes.set(key, sampler(groundMesh(terrain, ...tileOf(x, z), step)))
        return meshes.get(key)(x, z)
      }
      const [inner, outer] = [meshAt(beside(place, 0.08)), meshAt(beside(place, -0.12))]
      assert.ok(inner !== null && Math.abs(inner - place.top) < 0.3, `${place.name}, step ${step}: ${inner}, expected ${place.top}`)
      assert.ok(outer === null || outer < level, `${place.name}, step ${step}: ground ${outer} in front of the wall`)
      const out = meshAt(beside(place, -2.5))
      assert.ok(out === null || out < level || !water(...beside(place, -2.5)), `${place.name}, step ${step}: ground ${out} in the river`)
    }
  }
})

// The middle of the path, between two places of a quay.
const PROMENADES = [
  ['below Hotel Dorpat', 'harbour', [617, 76], [494, 113.6]],
  ['under Rahu sild', 'harbour', [482, 111.8], [440, 105.7]],
  ['old town, from Rahu sild to Kaarsild', 'harbour', [445, 106.5], [175.5, -49]],
  ['under Kaarsild', 'harbour', [175.5, -49], [161, -83]],
  ['north of Kaarsild', 'harbour', [161, -83], [139.5, -321]],
  ['Atlantis', 'terrace', [230, -71.8], [283, -0.5]],
  ['east path', 'east-path', [300, 1.6], [448, 60.8]],
  ['the ramp at Vabadussild', 'ramp', [84, -488], [72.4, -515]],
]
for (const [name, id, from, to] of PROMENADES) {
  test(`the player walks along the river: ${name}`, () => {
    const { line } = banks.lines.find(({ quay }) => quay.id === id)
    const [s0, s1] = [from, to].map((p) => line.project(...p).s)
    const stops = [s0, ...line.segments.map((g) => g.start).filter((s) => s > s0 && s < s1), s1]
    const path = stops.map((s) => line.at(s, 1.7)).map(({ x, z }) => [x, z])
    for (const points of [path, path.toReversed()]) {
      const w = walker(...points[0])
      for (const p of points.slice(1)) assert.equal(go(w, ...p, 120), true, `stopped at ${w.x.toFixed(1)}, ${w.z.toFixed(1)} on the way to ${p}`)
    }
  })
}

test('nobody falls into the river from a quay', () => {
  for (const place of edges(17)) {
    const w = walker(...beside(place, 1.6))
    assert.equal(go(w, ...beside(place, -6), 5, () => assert.equal(ground(w.x, w.z) > level || walk(w.x, w.z, w.floor) > level, true, place.name)), false, place.name)
    // The player can still leave the edge.
    const [x, z] = [w.x, w.z]
    go(w, ...beside(place, 2.4), 3)
    assert.ok(Math.hypot(w.x - x, w.z - z) > 0.5, `${place.name}: stuck`)
  }
})

test('stairs join the promenades', () => {
  for (const s of city.stairs) {
    const [a, b] = [s.line[0], s.line.at(-1)]
    if (![a, b].some((p) => banks.at(...p)?.built) && !String(s.id).endsWith('-steps')) continue
    const w = walker(...b, s.top)
    // The railing is close to the foot of some stairs.
    const foot = banks.at(...a)
    const { x, z } = foot?.built && foot.d < 1 && foot.d > 0 ? foot.line.at(foot.s, 1) : { x: a[0], z: a[1] }
    assert.equal(go(w, x, z, 40), true, `down ${s.id}, stopped at ${w.x}, ${w.z}`)
    const up = walker(...a, s.bottom)
    assert.equal(go(up, ...b, 40), true, `up ${s.id}, stopped at ${up.x}, ${up.z}`)
  }
})

test('near and far have equal lights and obstacles, and lamps and trees are not on the wall', () => {
  const keys = new Map([...edges(20)].map(({ x, z }) => [keyOf(...tileOf(x, z)), tileOf(x, z)]))
  for (const [tx, tz] of keys.values()) {
    const [near, far] = [true, false].map((n) => tileAt(tx, tz, n))
    assert.deepEqual(near.lights, far.lights)
    assert.deepEqual(near.colliders, far.colliders)
  }
  for (const [x, z] of [...city.lamps.map((l) => [l.x, l.z]), ...city.trees]) {
    const place = banks.at(x, z)
    if (place?.built) assert.ok(place.d > 0.9, `${x}, ${z}: ${place.d}`)
  }
})

test('the edge of the river stays within its budget', () => {
  const bare = loadCity({ quays: false })
  const count = (parts) => Object.values(parts).reduce((sum, p) => sum + (p.arrays.index?.length ?? 0) / 3, 0)
  const added = { near: 0, far: 0, parts: 0 }
  const keys = new Map([...edges(10)].map(({ x, z }) => [keyOf(...tileOf(x, z)), tileOf(x, z)]))
  for (const [tx, tz] of keys.values()) for (const near of [true, false]) {
    const [now, before] = [tileAt(tx, tz, near).parts, buildTile(tx, tz, near, bare).parts]
    added[near ? 'near' : 'far'] += count(now) - count(before)
    if (!near) added.parts += Object.keys(now).length - Object.keys(before).length
  }
  console.log(added, keys.size, 'tiles')
  assert.ok(added.near < 100_000 && added.far < 45_000, JSON.stringify(added))
  assert.ok(added.parts <= 8, JSON.stringify(added))
  for (const { x, z } of edges(40)) for (const { arrays } of Object.values(tileAt(...tileOf(x, z), true).parts)) assert.ok(!arrays.position?.some(Number.isNaN))
  assert.equal(TILE, 128)
})

test('the promenades are paved from the wall', () => {
  for (const place of edges(9)) {
    const [x, z] = beside(place, 1)
    const layers = surfaceLayers(city, [x - 5, x + 5, z - 5, z + 5])
    const over = ({ line, width }) => line?.some((p, i) => i && distanceToSegment(x, z, line[i - 1], p) <= width / 2 + 0.3)
    assert.ok(layers.some((l) => l.kind === SLAB && over(l)), place.name)
  }
})

test('the boats float in the river beside a quay', () => {
  for (const { x, z, heading } of city.boats) {
    const at = (s, d) => [x + Math.cos(heading) * s - Math.sin(heading) * d, z + Math.sin(heading) * s + Math.cos(heading) * d]
    for (const s of [0, 6, 13]) for (const d of [-2.1, 2.1]) assert.ok(water(...at(s, d)) && bed(...at(s, d)) < level, `${at(s, d)}`)
    assert.ok(Math.abs(banks.at(x, z).d) < 4)
  }
})

test('the river paths under the bridges have no heaps in them', () => {
  for (const [x, z] of [[173.8, -62], [169, -69.5], [470, 108], [456, 106]]) {
    const { line, s } = banks.at(x, z)
    for (const d of [0.5, 1.3, 2.1]) {
      const p = line.at(s, d)
      assert.ok(Math.abs(ground(p.x, p.z) - p.top) < 0.25, `${x}, ${z}, ${d}: ${ground(p.x, p.z)}`)
    }
  }
})
