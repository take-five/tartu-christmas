import * as THREE from 'three'
import { ROOMS } from '../rooms/list.js'
import { roomField, roomMaterial } from '../rooms/material.js'
import { SOLID } from '../tiles/buildTile.js'

/** Three corners at one place, with the given numbers at each corner. */
function nothing(sizes) {
  const geometry = new THREE.BufferGeometry()
  for (const [name, size] of Object.entries(sizes)) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(size * 3), size))
  return geometry
}
const CORNER = { position: 3, normal: 3, color: 3, uv: 2, surf: 2 }

/**
 * A hidden triangle of no size for each material of the tiles. Some materials, for example the hedge, are only in a few tiles, and
 * without this their shader is linked when the player comes there, which stops the page for 0.2 s. drawAll() prepares it behind the cover.
 */
export function tileSamples(materials) {
  const geometry = nothing(CORNER)
  return SOLID.filter((name) => materials[name]).map((name) => Object.assign(new THREE.Mesh(geometry, materials[name]), { visible: false, castShadow: true, receiveShadow: true }))
}

/**
 * The same for the rooms behind the shop windows. The page removes a room far from the player, and the shaders of the rooms with it
 * when no other room is there. These two meshes keep them.
 */
export function roomSamples(field) {
  const material = roomMaterial(roomField(field, ROOMS.find(({ hall }) => !hall), 0))
  const pieces = nothing(CORNER).setAttribute('lightStart', new THREE.InstancedBufferAttribute(new Float32Array(1), 1))
  return [new THREE.Mesh(nothing({ ...CORNER, light: 4 }), material), new THREE.InstancedMesh(pieces, material, 1)].map((mesh) => Object.assign(mesh, { visible: false, receiveShadow: true }))
}
