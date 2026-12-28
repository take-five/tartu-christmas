import * as THREE from 'three'
import { FeltPuppet } from '../felt/heroes/FeltPuppet.js'
import { EYES, leaningFront } from '../house/leaningHouse.js'
import { HOUSE_REST, Joints } from './bones.js'

const LEANING_HOUSE = 30236108
/** Seconds after the press: the three knocks end, the yawn is at its widest and ends, and the eyes are open. */
const [KNOCKED, WIDE, SHUT, OPEN] = [0.75, 1.9, 3.3, 3.9]
/** The size of the face, because its model is smaller than the house. */
const SIZE = 2
/** How far a lid turns until the eye is open, in radians, and the form of the eye around which it turns. */
const [LIFTS, EYE] = [1.2, new THREE.Matrix4().makeScale(0.945, 0.885, 0.42)]
/** The face is ten times larger than one of a figure, so its best model is right up to a larger distance. */
const DETAIL = 0.4
const { sin, max, min } = Math
const soft = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k) }

/** The turn of a lid. The eye is flat, so the lid turns around a ball and then becomes flat like the eye. */
export const lidAt = (rest, open) => EYE.clone().multiply(new THREE.Matrix4().makeRotationX(-LIFTS * open)).multiply(EYE.clone().invert()).premultiply(new THREE.Matrix4().makeTranslation(...rest.toArray()))

/** `open` goes from 0 to 1 for the eyes, and `yawns` for the mouth. `gaze` is the way of the pupils, in metres of the model. */
export function poseHouse(joints, { open, yawns, smiles, gaze: [x, y], time }) {
  const { puppet, rest } = joints
  joints.turn('Face')
  // The mouth is a line in the sleep. An awake house smiles with a small open mouth.
  const wide = max(0.02, 0.95 * yawns + smiles * (0.38 + 0.04 * sin(time * 1.4)))
  joints.turn('Jaw', null, undefined, { size: [1 - 0.12 * yawns, wide, 1] })
  for (const [side, k] of [['L', 1], ['R', -1]]) {
    puppet.set(`${side}Lid`, lidAt(rest[`${side}Lid`], open))
    joints.turn(`${side}Pupil`, null, undefined, { move: [x, y, 0] })
    // Raised brows look friendly, and in the sleep they hang to the outer side.
    joints.turn(`${side}Brow`, null, [0, 0, k * (0.1 * max(open, yawns) - 0.13)], { move: [0, 0.11 * max(open, yawns * 1.4) - 0.03, 0] })
  }
}

/** The Leaning House: three knocks on its door, and it yawns and opens its eyes. After that it looks at the player and blinks. */
export function leaningHouse({ city, field, prepare }) {
  const { ground } = city.terrain
  const site = city.landmarks.find(({ id }) => id === LEANING_HOUSE)
  const { front, base, at, leanAt } = leaningFront(site, ground)
  const half = front.length / 2
  const puppet = new FeltPuppet(field, HOUSE_REST, { leaning: Object.keys(HOUSE_REST) }, { ball: [1, 2.2], spots: 0, fades: false, prepare, glow: { value: new THREE.Vector3(0.3, 0, 0) } })
  const joints = new Joints(puppet, HOUSE_REST)
  puppet.group.scale.setScalar(SIZE)
  puppet.group.position.y = -SIZE * HOUSE_REST.Face.y
  const group = new THREE.Group().add(puppet.group)
  const eye = at(half, EYES, 0)
  group.position.set(...at(half, EYES, 0.02))
  group.rotation.set(0, Math.atan2(...front.n), leanAt(EYES), 'YXZ')
  const [fx, , fz] = front.at(half + 0.6, 0, 9.3)
  const foot = { x: fx, y: ground(fx, fz), z: fz }
  const gaze = [0, 0]
  return {
    foot, puppet,
    look: [eye[0], base + 7.6, eye[2]],
    meshes: [group],
    update({ since, isAwake, time, dt, isCalm, player }) {
      const t = since ?? (isAwake ? 1e3 : 0)
      // The knocks shake it a little.
      const knock = isCalm || t > KNOCKED + 0.4 ? 0 : 0.03 * sin(t * 40) * max(0, 1 - ((t % 0.25) * 6))
      const yawns = t < SHUT + 0.6 ? soft((t - KNOCKED) / (WIDE - KNOCKED)) * (1 - soft((t - WIDE - 0.5) / (SHUT - WIDE - 0.5))) : 0
      // One look with small eyes, closed again in the yawn, and then wide open.
      const peeps = 0.35 * soft((t - 0.5) / 0.3) * (1 - soft((t - 1) / 0.4))
      const blinks = t > OPEN + 1 && time % 5.1 < 0.16 ? 1 : 0
      const open = max(peeps, soft((t - SHUT + 0.3) / (OPEN - SHUT + 0.3))) * (1 - blinks)
      group.position.y = eye[1] + knock
      // The pupils go to the player.
      const [dx, dz] = [player.x - eye[0], player.z - eye[2]]
      const far = Math.hypot(dx, dz) || 1
      const side = -(dx * front.r[0] + dz * front.r[1]) / far
      const goal = [0.13 * side, -0.12 * min(1, 9 / far)]
      goal.forEach((to, i) => { gaze[i] += (to - gaze[i]) * min(1, dt * 4) })
      poseHouse(joints, { open, yawns, smiles: soft((t - SHUT) / 0.5), gaze, time })
      puppet.show(min(far * DETAIL, 100))
    },
  }
}
