import * as THREE from 'three'
import { wallFrame } from '../geo/MeshBuilder.js'
import { heading, place } from './layout.js'

/** Posts and walls go this far below the floor of a prop, because the ground falls away under it. */
export const FOOT = -0.35

/** Local frame of a prop: s to its right, y up, d to its front. */
export function propFrame(u, v, du, dv) {
  const a = heading(du, dv)
  const [x, z] = place(u, v)
  const n = [Math.sin(a), Math.cos(a)]
  return { ...wallFrame([x, z], [n[1], -n[0]], n), angle: a, x, z }
}

/** The highest ground under a prop. Its floor is there, so that no part of it is below the snow. */
export const floorUnder = (f, s, d, ground) => Math.max(...[[0, 0], [-s, -d], [s, -d], [-s, d], [s, d]].map((p) => {
  const [x, , z] = f.at(p[0], 0, p[1])
  return ground(x, z)
}))

/** The outline of a prop as an obstacle. */
export const outline = (f, s, d) => ({ ring: [[-s, -d], [s, -d], [s, d], [-s, d]].map(([a, b]) => { const [x, , z] = f.at(a, 0, b); return [x, z] }) })

/** A square beam between two points of the world. */
export function beam(builder, a, b, k, colour) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const m = new THREE.Matrix4().lookAt(p, q, new THREE.Vector3(0.01, 1, 0.01)).setPosition(p.clone().add(q).multiplyScalar(0.5))
  builder.add(new THREE.BoxGeometry(k * 2, k * 2, p.distanceTo(q)), m, colour)
}

/** A thin rod with three sides, for wires and bent tubes. */
export function rod(builder, a, b, r, colour) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())
  builder.add(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 3, 1, true), new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), turn, new THREE.Vector3(1, 1, 1)), colour)
}
