import * as THREE from 'three'

/** An arm keeps a small bend, because a straight one has no direction for its elbow. */
const LONGEST = 0.985
const way = new THREE.Vector3()

/** The turn from one direction to another. Both vectors become 1 long. */
export const swing = (from, to) => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(from.normalize(), to.normalize())))

/** The joint between two bones that reach from `a` to `goal`, on the side of `pole`. A `goal` that is too far away or too near moves. */
export function elbowOf(a, goal, long, short, pole, target = new THREE.Vector3()) {
  way.subVectors(goal, a)
  const far = Math.max(Math.abs(long - short) + 0.02, Math.min(way.length(), (long + short) * LONGEST))
  way.normalize()
  pole.addScaledVector(way, -pole.dot(way)).normalize()
  const along = (long ** 2 - short ** 2 + far ** 2) / (2 * far)
  goal.copy(a).addScaledVector(way, far)
  return target.copy(a).addScaledVector(way, along).addScaledVector(pole, Math.sqrt(Math.max(0, long ** 2 - along ** 2)))
}
