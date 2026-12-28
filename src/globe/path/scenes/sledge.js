import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'

/** The seat on the bale of straw above the snow, in metres. */
export const SEAT = 0.6

/** A sledge with a bale of straw, because the bear is too heavy for the others. `more` metres of boards behind the bale have room for children. */
export function largeSledge(more = 0) {
  const builder = new MeshBuilder()
  const [WOOD, PALE, STRAW, RED, STEEL] = ['#8a5a30', '#c79457', '#d8a94e', '#b8323c', '#8f98a2'].map(rgb)
  const box = (w, h, d, x, y, z, colour) => builder.add(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeTranslation(x, y, z), colour)
  for (const k of [-0.32, 0.32]) {
    const runner = new THREE.CatmullRomCurve3([[k, 0.03, -0.75 - more], [k, 0.03, 0.5], [k, 0.12, 0.78], [k, 0.36, 0.86], [k, 0.44, 0.74]].map((p) => new THREE.Vector3(...p)))
    builder.add(new THREE.TubeGeometry(runner, 14, 0.03, 5), new THREE.Matrix4(), STEEL)
    for (let z = 0.42; z > -0.7 - more; z -= 0.46) box(0.05, 0.16, 0.06, k, 0.12, z, WOOD)
  }
  for (let k = 0; k < 9 + Math.round(more / 0.16); k++) box(0.78, 0.035, 0.14, 0, 0.21, 0.6 - k * 0.16, k % 2 ? PALE : WOOD)
  box(0.74, 0.36, 0.56, 0, SEAT - 0.19, -0.22, STRAW)
  for (const z of [-0.38, -0.06]) box(0.76, 0.38, 0.05, 0, SEAT - 0.19, z, RED)
  return builder
}

/** One metre of rope along z. stretch() puts it between two points. */
export function rope(radius = 0.014) {
  const builder = new MeshBuilder()
  builder.add(new THREE.CylinderGeometry(radius, radius, 1, 5).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.Matrix4(), rgb('#d8c9a4'))
  return builder
}

export function stretch(mesh, from, to) {
  mesh.position.copy(from)
  mesh.lookAt(to)
  mesh.scale.set(1, 1, from.distanceTo(to))
}
