import * as THREE from 'three'
import { closeHand } from './gestures.js'

// The recordings have no people who carry something. These clips keep the legs of a recording and give the arms a new direction.
// A direction is [out, up, forward] from the body, for the upper arm and for the forearm. `still` is the share of the arm swing that goes away.
const HANGING = { upper: [0.2, -1, 0], fore: [0.1, -1, 0.08], still: 0.8 }
const TO_ROPE = { upper: [0.42, -1, 0.05], fore: [0.5, -1, 0.3], still: 0.9 }
// The hands hold a wrap together from inside.
const FOLDED = { upper: [0.16, -1, 0.06], fore: [-0.42, -0.5, 0.75], still: 0.93 }
// The lead goes ahead and down to the dog.
const TO_DOG = { upper: [0.2, -1, 0.12], fore: [0.12, -0.62, 0.85], still: 0.82 }
const both = (arm) => ({ L: arm, R: arm })
const HOLDS = {
  child: { 'rope-left': { L: TO_ROPE }, 'rope-right': { R: TO_ROPE } },
  male: { carry: both(HANGING), lead: { L: TO_DOG } },
  female: { carry: both(HANGING), wrap: both(FOLDED) },
}
const STAND = 'idle_a'

/** The moves of a character with something in the hands: { name, base, shape }, see moves/index.js. Each hold has one for walking and one for standing. */
export function heldMoves({ age, sex, clips }) {
  const adult = age !== 'child'
  const walk = adult && sex === 'female' ? 'walk_slow' : 'walk_a'
  if (!clips[walk] || !clips[STAND]) return []
  return Object.entries(HOLDS[adult ? sex : 'child'] ?? {}).flatMap(([hold, arms]) => [{ name: `walk-${hold}`, base: walk, shape: (rig) => poseArms(rig, arms) }, { name: `idle-${hold}`, base: STAND, shape: (rig) => poseArms(rig, arms) }])
}

const from = new THREE.Vector3()
const to = new THREE.Vector3()
const parent = new THREE.Quaternion()
const world = new THREE.Quaternion()
const place = new THREE.Vector3()
const size = new THREE.Vector3()
const swing = new THREE.Quaternion()

/** Turns a bone so that its child lies in a direction, and keeps a part of the recorded direction. */
function aim(bone, child, [x, y, z], share) {
  child.updateWorldMatrix(true, false)
  from.setFromMatrixPosition(child.matrixWorld).sub(to.setFromMatrixPosition(bone.matrixWorld)).normalize()
  to.set(x, y, z).normalize().lerp(from, 1 - share).normalize()
  // The call above has brought these matrices up to date.
  bone.parent.matrixWorld.decompose(place, parent, size)
  bone.matrixWorld.decompose(place, world, size)
  bone.quaternion.copy(parent.invert().multiply(swing.setFromUnitVectors(from, to)).multiply(world))
}

function poseArms({ bones, root }, arms) {
  for (const [side, { upper, fore, still }] of Object.entries(arms)) {
    const out = ([x, y, z]) => [side === 'L' ? x : -x, y, z]
    const [arm, forearm, hand] = ['UpperArm', 'Forearm', 'Hand'].map((name) => bones.get(side + name))
    aim(arm, forearm, out(upper), still)
    aim(forearm, hand, out(fore), still)
    closeHand({ bones }, side)
  }
  root.updateMatrixWorld(true)
}
