import * as THREE from 'three'

// The recordings have no people who carry something. These clips keep the legs of a recording and give the arms a new direction.
// A direction is [out, up, forward] from the body, for the upper arm and for the forearm. `still` is the share of the arm swing that goes away.
const HANGING = { upper: [0.2, -1, 0], fore: [0.1, -1, 0.08], still: 0.8 }
const TO_ROPE = { upper: [0.42, -1, 0.05], fore: [0.5, -1, 0.3], still: 0.9 }
// The hands hold a wrap together from inside.
const FOLDED = { upper: [0.16, -1, 0.06], fore: [-0.42, -0.5, 0.75], still: 0.93 }
const both = (arm) => ({ L: arm, R: arm })
const HOLDS = {
  child: { 'rope-left': { L: TO_ROPE }, 'rope-right': { R: TO_ROPE } },
  male: { carry: both(HANGING) },
  female: { carry: both(HANGING), wrap: both(FOLDED) },
}
const STAND = 'idle_a'
/** Turn of each finger joint of a closed hand. */
const [CLOSED, THUMB] = [1.05, 0.35]
const FINGERS = [1, 2, 3, 4].flatMap((finger) => ['', 1, 2].map((joint) => `Finger${finger}${joint}`))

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
    for (const name of FINGERS) bones.get(side + name)?.rotateZ(CLOSED)
    for (const joint of ['', 1, 2]) bones.get(`${side}Finger0${joint}`)?.rotateZ(THUMB)
  }
  root.updateMatrixWorld(true)
}
