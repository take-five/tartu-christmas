import * as THREE from 'three'
import { scaled } from './musicGestures.js'

// Poses of people who play a trumpet or a trombone. The frame of an instrument starts at the lips: +z leads along the tube, +x to the left of the player, and +y up.
// scenes/wear/brass.js draws the instruments in the same frames, so the hands meet them.
/** `angles` are in radians, and a positive pitch is down. */
const turnOf = ({ yaw, pitch, roll = 0 }) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))

/**
 * `hands` are the middles of the closed hands in the frame of the instrument, in metres. `plays` and `low` are its directions at the lips and in a short rest, when it is
 * `drop` metres [left, up, ahead] away from them. In a pause its mouthpiece is at `rest`, a place as in musicGestures.js. `out` moves the elbows to the side.
 */
export const TRUMPET = {
  hands: { L: [0.036, -0.05, 0.232], R: [-0.022, 0.024, 0.236] },
  plays: turnOf({ yaw: 0, pitch: 0.1 }),
  low: turnOf({ yaw: 0.12, pitch: 0.42 }),
  drop: [0.01, -0.075, 0.03],
  rest: { at: [-0.05, 0.765, 0.19], turn: turnOf({ yaw: 0.55, pitch: 0.75 }) },
  out: { L: 0.6, R: 0.75 },
}
export const TROMBONE = {
  hands: { L: [0.043, -0.015, 0.075], R: [0.043, -0.015, 0.17] },
  plays: turnOf({ yaw: -0.2, pitch: 0.2 }),
  low: turnOf({ yaw: -0.12, pitch: 0.45 }),
  drop: [0.01, -0.06, 0.035],
  rest: { at: [-0.05, 0.71, 0.27], turn: turnOf({ yaw: 0.15, pitch: 1.3 }) },
  out: { L: 0.7, R: 0.6 },
}
/** The hand leads the slide this far from the first position to the seventh, in metres. That is less than on a real trombone, because an arm of the figures is short. */
export const SLIDE = 0.31
/** The trumpet goes up by this angle in the loudest notes. */
const RISES = 0.1
/** A clip leads from a low instrument to the lips in this share of its first half. The rest is for louder notes or for the slide. */
const LIFTS = { trumpet: 0.6, trombone: 0.2 }

/** The direction of an instrument, and its place seen from the lips. `up` is 0 in a short rest and 1 at the lips, and `force` is the loudness from 0 to 1. */
export function heldAt({ plays, low, drop }, up, force = 0) {
  const turn = low.clone().slerp(plays, up).multiply(turnOf({ yaw: 0, pitch: -RISES * force }))
  return { turn, away: new THREE.Vector3(...drop).multiplyScalar(1 - up) }
}

/** The moment of a clip, as a share of its length. `more` is the loudness for a trumpet and the place of the slide for a trombone, from 0 to 1. */
export function momentOf(kind, up, more) {
  const lift = LIFTS[kind]
  return (up < 1 ? up * lift : lift + more * (1 - lift)) / 2
}

/** The second half of a clip goes back, because every clip is a loop. */
function partOf(kind, phase) {
  const share = 1 - Math.abs(2 * phase - 1)
  const lift = LIFTS[kind]
  return share < lift ? { up: share / lift, more: 0 } : { up: 1, more: (share - lift) / (1 - lift) }
}

const lipsOf = (rig) => rig.at('LUpperlip').add(rig.at('RUpperlip')).divideScalar(2)

function holds(rig, { hands, out }, from, turn, slide = 0) {
  for (const side of ['L', 'R']) {
    const place = new THREE.Vector3(...hands[side])
    if (side === 'R') place.z += slide
    rig.grip(side, place.applyQuaternion(turn).add(from).toArray(), out[side])
  }
}

function trumpet(rig, phase) {
  const { up, more } = partOf('trumpet', phase)
  rig.turn('Spine1', { pitch: 0.05 * (1 - up) - 0.05 * more })
  rig.turn('Neck', { pitch: 0.1 * (1 - up) + 0.04 })
  const { turn, away } = heldAt(TRUMPET, up, more)
  holds(rig, TRUMPET, lipsOf(rig).add(away), turn)
  rig.root.updateMatrixWorld(true)
}

function trombone(rig, phase) {
  const { up, more } = partOf('trombone', phase)
  // The right shoulder goes ahead with the slide, and the face stays where it is.
  const twist = 0.08 + 0.3 * more
  rig.turn('Spine1', { yaw: twist, pitch: 0.05 * (1 - up) })
  rig.turn('Neck', { yaw: -twist, pitch: 0.1 * (1 - up) + 0.04 })
  const { turn, away } = heldAt(TROMBONE, up)
  holds(rig, TROMBONE, lipsOf(rig).add(away), turn, more * SLIDE)
  rig.root.updateMatrixWorld(true)
}

/** Both hands hold the instrument before the belly. */
function rests(rig, phase, eye, kind) {
  holds(rig, kind, new THREE.Vector3(...scaled(kind.rest.at, eye)), kind.rest.turn)
  rig.root.updateMatrixWorld(true)
}

/** In the form of VIOLINIST in musicGestures.js. */
export const BRASS = {
  trumpet: { isStill: true, shape: trumpet },
  trumpetRest: { shape: (rig, phase, eye) => rests(rig, phase, eye, TRUMPET) },
  trombone: { isStill: true, shape: trombone },
  tromboneRest: { shape: (rig, phase, eye) => rests(rig, phase, eye, TROMBONE) },
}
