import * as THREE from 'three'

/** Far tiles draw glow with the snow material, which takes only the part of a colour above 1 as light. */
export const shine = (colour, far) => (far ? colour.map((v) => 1 + v * 0.8) : colour)

/** Square bar between two points of the scene. */
export function bar(builder, a, b, thick, colour) {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const way = q.clone().sub(p)
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
  builder.add(new THREE.BoxGeometry(thick, way.length(), thick), turn.setPosition(p.add(q).multiplyScalar(0.5)), colour)
}

/** Upright cylinder. */
export function pole(builder, [x, y, z], top, radius, colour, sides = 8) {
  builder.add(new THREE.CylinderGeometry(radius, radius, top - y, sides, 1, true), new THREE.Matrix4().makeTranslation(x, (y + top) / 2, z), colour)
}
