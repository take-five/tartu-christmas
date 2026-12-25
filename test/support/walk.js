import * as THREE from 'three'
import { buildTile } from '../../src/tiles/buildTile.js'
import { keyOf, tileOf } from '../../src/tiles/grid.js'

globalThis.addEventListener ??= () => {}
globalThis.document ??= { addEventListener() {} }
const { Walker } = await import('../../src/player/Walker.js')

/** Returns walker(x, z), which puts a player on the ground of the city. With `near` the fronts of the houses stop the player too. */
export function walkerIn(city, { near = false } = {}) {
  const loaded = new Map()
  const collidersAt = (tx, tz) => {
    const key = keyOf(tx, tz)
    if (!loaded.has(key)) {
      const { colliders, fronts } = buildTile(tx, tz, near, city, true)
      loaded.set(key, [...colliders, ...fronts])
    }
    return loaded.get(key)
  }
  const world = {
    city,
    isOpen: () => true,
    collidersAround: (x, z) => {
      const [tx, tz] = tileOf(x, z)
      return [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((k) => collidersAt(tx + i, tz + k)))
    },
  }
  return (x, z, extra = {}) => {
    const w = new Walker(new THREE.PerspectiveCamera(), { addEventListener() {} }, { ...world, ...extra })
    w.show({ from: [x, city.terrain.walk(x, z, 50) + 1.68, z], to: [x + 1, 0, z] })
    return w
  }
}

/** Walks towards a point until it is reached or the time is over. */
export function go(w, x, z, seconds = 60) {
  w.held.add('KeyW')
  for (let t = 0; t < seconds * 60; t++) {
    if (Math.hypot(x - w.x, z - w.z) < 0.5) return true
    w.yaw = Math.atan2(w.x - x, w.z - z)
    w.update(1 / 60)
  }
  return false
}
