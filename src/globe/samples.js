import * as THREE from 'three'
import { SOLID } from '../tiles/buildTile.js'

/**
 * A hidden triangle of no size for each material of the tiles. Some materials, for example the hedge, are only in a few tiles, and
 * without this their shader is linked when the player comes there, which stops the page for 0.2 s. drawAll() prepares it behind the cover.
 */
export function tileSamples(materials) {
  const nothing = new THREE.BufferGeometry()
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['surf', 2]]) nothing.setAttribute(name, new THREE.BufferAttribute(new Float32Array(size * 3), size))
  return SOLID.filter((name) => materials[name]).map((name) => Object.assign(new THREE.Mesh(nothing, materials[name]), { visible: false, castShadow: true, receiveShadow: true }))
}
