import * as THREE from 'three'

/** Metres of the arm of a grown person: the shoulder to the elbow, and the elbow to the wrist. */
export const [UPPER, FORE] = [0.29, 0.26]
/** The fingers begin this far ahead of the middle of the palm, in metres. */
export const KNUCKLES = 0.015
/** The wrist in the frame of the palm. */
const WRIST = [0, 0.02, -0.105]
/** The right shoulder from the eyes of a player who bends forward: right, up and ahead. */
const SHOULDER = [0.15, -0.32, 0.08]
/** The hand turns to the side by at most this much from the way across the fur, in radians. */
const ASIDE = 0.45
/** The elbow hangs down and points a little outwards. */
const [DOWN, OUT] = [1, 0.35]

const knuckle = new THREE.Matrix4()
const [x, y, z, way, right, pole] = Array.from({ length: 6 }, () => new THREE.Vector3())

/**
 * The right arm of the player with the palm at `at`. `up` is the normal of the fur there, `along` the way of the stroke, and `eye` { x, y, z, yaw }.
 * Returns { at, palm, fingers, wrist, elbow, shoulder }. `fingers` is the frame of the knuckles, and `palm` is a matrix: y leads away from the fur, z to the finger tips and x to the thumb.
 */
export function armTo({ at, up, along, bend = 0 }, eye) {
  const [sin, cos] = [Math.sin(eye.yaw), Math.cos(eye.yaw)]
  right.set(cos, 0, -sin)
  const shoulder = new THREE.Vector3(eye.x, eye.y + SHOULDER[1], eye.z).addScaledVector(right, SHOULDER[0])
  shoulder.x -= sin * SHOULDER[2]
  shoulder.z -= cos * SHOULDER[2]
  y.copy(up).normalize()
  way.copy(at).sub(shoulder)
  // The fingers lie across the neck, as far as the wrist can turn.
  z.crossVectors(along, y).normalize()
  if (z.dot(way) < 0) z.negate()
  x.crossVectors(y, z)
  const aside = Math.atan2(way.dot(x), way.dot(z))
  z.applyAxisAngle(y, Math.max(-ASIDE, Math.min(ASIDE, aside)))
  x.crossVectors(y, z)
  const palm = new THREE.Matrix4().makeBasis(x, y, z).setPosition(at)
  const wrist = new THREE.Vector3(...WRIST).applyMatrix4(palm)
  way.copy(wrist).sub(shoulder)
  // The player leans forward when the arm is too short.
  const far = way.length() - (UPPER + FORE) * 0.97
  if (far > 0) shoulder.addScaledVector(way.normalize(), far)
  way.copy(wrist).sub(shoulder)
  const d = way.length()
  way.divideScalar(d)
  const share = (UPPER ** 2 - FORE ** 2 + d ** 2) / (2 * d)
  pole.set(0, -DOWN, 0).addScaledVector(right, OUT)
  pole.addScaledVector(way, -pole.dot(way)).normalize()
  const elbow = shoulder.clone().addScaledVector(way, share).addScaledVector(pole, Math.sqrt(Math.max(0, UPPER ** 2 - share ** 2)))
  const fingers = palm.clone().multiply(knuckle.makeRotationX(bend).setPosition(0, 0, KNUCKLES))
  return { at, palm, fingers, wrist, elbow, shoulder }
}
