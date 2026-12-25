import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { ROOMS } from '../../src/rooms/list.js'
import { buildTile } from '../../src/tiles/buildTile.js'
import { tileOf } from '../../src/tiles/grid.js'
import { loadCity } from '../centre.js'
import { go, walkerIn } from '../support/walk.js'

const city = loadCity()
const walker = walkerIn(city, { near: true })
const withoutFronts = walkerIn(city)
/** The camera leaves out what is nearer than this at the corners of a wide picture. */
const NOT_DRAWN = 0.22

/** Metres from a place to the drawn wall in a direction, at the height of the eyes. A house can belong to the next tile. */
function wallAhead([x, y, z], [dx, dz]) {
  const [tx, tz] = tileOf(x, z)
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(dx, 0, dz))
  const hits = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => {
    const { parts } = buildTile(tx + i, tz + k, true, city, true)
    return ['plaster', 'brick', 'printed', 'window', 'wood'].filter((name) => parts[name]).flatMap((name) => {
      const { position, index } = parts[name].arrays
      const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setIndex(new THREE.BufferAttribute(index, 1))
      return ray.intersectObject(new THREE.Mesh(geometry))
    })
  }))
  return Math.min(...hits.map(({ distance }) => distance))
}

test('a player who walks against a front that stands out does not see through it', () => {
  // A place 3 m in front of the wall, and a place in the wall.
  for (const [name, from, to] of [
    ['Kvartal', [316.9, 325.2], [318.84, 327.47]],
    ['Wilhelm Struve', [-148.6, 412], [-146.13, 410.31]],
    ['Eller school', [-350.07, 400.24], [-348.73, 402.92]],
    // The map leaves out this corner of the hall.
    ['Atlantis', [326.1, -36.4], [324.1, -34.2]],
  ]) {
    const w = walker(...from)
    const way = [to[0] - from[0], to[1] - from[1]].map((v, _, all) => v / Math.hypot(...all))
    const free = wallAhead([w.x, w.y, w.z], way)
    go(w, from[0] + way[0] * 9, from[1] + way[1] * 9, 4)
    const gone = (w.x - from[0]) * way[0] + (w.z - from[1]) * way[1]
    assert.ok(gone > 1, `${name}: the player reaches the wall`)
    assert.ok(free - gone > NOT_DRAWN * 0.9, `${name}: ${(free - gone).toFixed(2)} m from the wall`)
  }
})

test('the fronts leave the doors of the rooms open', () => {
  let open = 0
  for (const room of ROOMS) for (const [i, { frame: { into }, middle: [x, z] }] of room.doors.entries()) {
    const at = (v) => [x + into[0] * v, z + into[1] * v]
    // Some doors lead to a car park or an upper floor. There the player does not come in without the fronts either.
    if (!go(withoutFronts(...at(-2)), ...at(0.8), 6)) continue
    open++
    assert.ok(go(walker(...at(-2)), ...at(0.8), 6), `door ${i} of ${room.name}`)
  }
  assert.ok(open >= 10, `${open} doors`)
})
