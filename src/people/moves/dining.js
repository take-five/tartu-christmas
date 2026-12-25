import * as THREE from 'three'
import { FORK_IN_HAND, GRIP, PLACES, TABLE, VESSEL, handFrame } from '../tableware/holding.js'

// People at a table. The recordings are from a lower table than those of the cafes, and nobody in them eats or drinks.
const soft = (t) => t * t * (3 - 2 * t)
/** From 0 to 1 between two moments. */
const ease = (t, from, to) => soft(Math.min(1, Math.max(0, (t - from) / (to - from))))
const mix = (a, b, share) => a + (b - a) * share
const at = (x, y, z) => new THREE.Vector3(x, y, z)
const angles = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'))

/** The hip joint is this far above the seat, in metres. */
const HIP = 0.07
/**
 * How the recordings change. `lean` brings the back forward, in radians, and `reach` does so while a hand takes something.
 * The wrists lie `high` above the table. They go from the distances `from` before the hips to those of `to`, because the edges
 * of the tables are 0.26 to 0.35 m away.
 */
const FITS = {
  female: { lean: 0.32, reach: 0.26, high: 0.036, from: [0.13, 0.26], to: [0.31, 0.38] },
  male: { lean: 0, reach: 0.05, high: 0.046, from: [0.31, 0.47], to: [0.31, 0.38] },
}
/** How far the elbows are out to the side. Lower ones would bring the arms through the edge of the table. */
const ELBOWS = 1.1
/** The mouth seen from the joint of the head. */
const MOUTH = at(0, 0.025, 0.122)

const topOf = (rig) => rig.at('LThigh').y - HIP + TABLE

/** In this skeleton the thighs hang on the first bone of the back, so they turn back. The arms hang on the neck, which stays. */
function lean(rig, by) {
  for (const [name, share] of [['Spine', 0.5], ['LThigh', -0.5], ['RThigh', -0.5], ['Spine1', 0.3], ['Spine2', 0.2], ['Head', -0.7]]) rig.turn(name, { pitch: by * share })
}

const turnOf = (rig, name) => rig.bones.get(name).getWorldQuaternion(new THREE.Quaternion())
/** Brings a wrist to a place and gives the hand a turn in the world. */
function place(rig, side, wrist, turn, out) {
  rig.hand(side, wrist.toArray(), out)
  rig.turn(`${side}Hand`, turn.clone().multiply(turnOf(rig, `${side}Hand`).invert()))
}

/** Lays the hands on the table and returns its height. They stay there while the back leans `more` forward. */
function lay(rig, { lean: by, high, from, to }, more = 0) {
  const top = topOf(rig)
  // The hands stay flat when the back leans.
  const turns = { L: turnOf(rig, 'LHand'), R: turnOf(rig, 'RHand') }
  if (by) lean(rig, by)
  const hands = ['L', 'R'].map((side) => {
    const wrist = rig.at(`${side}Hand`)
    const ahead = Math.min(1.1, Math.max(-0.1, (wrist.z - from[0]) / (from[1] - from[0])))
    wrist.setY(top + high).setZ(mix(...to, ahead))
    return { side, wrist, turn: turns[side] }
  })
  if (more) lean(rig, more)
  for (const { side, wrist, turn } of hands) place(rig, side, wrist, turn, ELBOWS)
  return top
}

/** Bends the fingers of the right hand from their rest pose. `share` is 0 for the recorded fingers. */
function bend(rig, { fingers, thumb }, share) {
  const joints = [...[1, 2, 3, 4].flatMap((finger) => ['', 1, 2].map((joint, k) => [`RFinger${finger}${joint}`, fingers[k]])), ...['', 1, 2].map((joint, k) => [`RFinger0${joint}`, thumb[k]])]
  for (const [name, by] of joints) {
    const bone = rig.bones.get(name)
    const own = rig.rest.get(name)
    const above = rig.rest.get(name.length > 8 ? name.slice(0, -1) : 'RHand')
    const held = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(above).invert().multiply(new THREE.Matrix4().extractRotation(own)))
    bone.quaternion.slerp(held.multiply(angles(0, 0, by)), share)
  }
  rig.bones.get('RHand').updateMatrixWorld(true)
}
const AROUND = { fingers: [0.45, 0.6, 0.45], thumb: [0.1, 0.3, 0.3] }
const PINCH = { fingers: [0.75, 0.8, 0.5], thumb: [0.15, 0.3, 0.3] }

/** Moves the right hand from the table to the thing that it holds and back. `share` is 1 while it holds it, and `out` moves the elbow to the side. */
function take(rig, held, share, fingers, out) {
  const [wrist, turn] = [rig.at('RHand'), turnOf(rig, 'RHand')]
  // The hand goes around the things on the table and not through them.
  const around = Math.sin(share * Math.PI)
  const goal = wrist.lerp(held.wrist, share).add(at(0, 0.045 * around, -0.05 * around))
  bend(rig, fingers, share)
  place(rig, 'R', goal, turn.slerp(held.turn, share), out)
}

/** The hand that has a thing with this place and turn, when `inHand` is the place of that thing in the frame of the hand. */
function handFor(rig, thing, inHand) {
  const frame = thing.multiply(inHand.clone().invert())
  const [wrist, turn, size] = [at(0, 0, 0), new THREE.Quaternion(), at(1, 1, 1)]
  frame.multiply(handFrame(rig.rest).invert()).multiply(rig.rest.get('RHand')).decompose(wrist, turn, size)
  return { wrist, turn }
}

const mouthOf = (rig) => {
  const turn = turnOf(rig, 'Head').multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(rig.rest.get('Head'))).invert())
  return MOUTH.clone().applyQuaternion(turn).add(rig.at('Head'))
}

/** Seconds. The hand has the thing from the first to the second moment of `held`, see tableware/Tableware.js. The mouth is open during `mouth`, at most by the share `open`, see expression.js. */
export const SIP = { duration: 5.2, held: [1.3, 4.2], mouth: [2.25, 3.35], open: 0.35 }
export const BITE = { duration: 5.4, held: [1.1, 4.4], mouth: [2.45, 3.45], open: 0.9 }

function sip(rig, phase, fit) {
  const t = phase * SIP.duration
  const up = ease(t, 1.55, 2.4) - ease(t, 3.15, 3.95)
  const takes = ease(t, 0.2, 1.15) - ease(t, 4.25, 5.1)
  const top = lay(rig, fit, fit.reach * takes * (1 - 0.7 * up))
  const drinks = ease(t, 2.3, 2.75) - ease(t, 2.9, 3.25)
  rig.turn('Head', { pitch: 0.12 * up - 0.24 * drinks })
  const [x, z] = PLACES.vessel
  const tilt = 0.25 * up + 0.7 * drinks
  const turn = angles(-tilt, 0, 0)
  // The near side of the rim is at the lips.
  const high = at(0, -VESSEL.high, VESSEL.wide).applyQuaternion(turn).add(mouthOf(rig))
  const from = at(x, top + VESSEL.foot, z)
  const cup = new THREE.Matrix4().compose(from.lerp(high, up), turn.multiply(angles(0, mix(0.5, 1.15, up), 0)), at(1, 1, 1))
  take(rig, handFor(rig, cup, GRIP), takes, AROUND, mix(ELBOWS, 0.6, up))
}

/** The frame of a fork whose tines point along `way`. */
export function forkAt(tip, way, up = [0, 1, 0]) {
  const z = at(...way).normalize()
  const x = at(...up).cross(z).normalize()
  return { tip, turn: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z)) }
}
/** The fork lies beside the cake. Its handle points to the right, so that the arm does not go through the cup. */
export const FORK_REST = { way: [0.8, -0.06, 0.6], tip: [-0.028, 0.016, 0.045] }

function bite(rig, phase, fit) {
  const t = phase * BITE.duration
  const up = ease(t, 2.1, 2.9) - ease(t, 3.2, 3.95)
  const takes = ease(t, 0.15, 1) - ease(t, 4.4, 5.3)
  const top = lay(rig, fit, fit.reach * takes * (1 - 0.7 * up) + 0.1 * up)
  rig.turn('Head', { pitch: 0.2 * up })
  const [x, z] = PLACES.plate
  const lies = forkAt(at(x + FORK_REST.tip[0], top + FORK_REST.tip[1], z + FORK_REST.tip[2]), FORK_REST.way)
  const cuts = forkAt(at(x, top + mix(0.075, 0.035, ease(t, 1.65, 1.9)), z), [0.4, -0.5, 0.77])
  const eats = forkAt(mouthOf(rig).add(at(0, 0, -0.012)), [0.62, 0.12, -0.78], [0, 0.85, 0.5])
  const starts = ease(t, 1.35, 1.7) - ease(t, 3.6, 4.15)
  const tip = lies.tip.lerp(cuts.tip, starts).lerp(eats.tip, up)
  const turn = lies.turn.slerp(cuts.turn, starts).slerp(eats.turn, up)
  take(rig, handFor(rig, new THREE.Matrix4().compose(tip, turn, at(1, 1, 1)), FORK_IN_HAND), takes, PINCH, mix(ELBOWS, 0.4, up))
}

/** Seconds. */
const TALK = 4.6
const wave = (t) => Math.sin(t * Math.PI * 2)
/** Both hands leave the table and go with the words. */
function explain(rig, phase, fit) {
  const t = phase * TALK
  const top = lay(rig, fit)
  const [right, left] = [ease(t, 0.1, 0.8) - ease(t, 3.6, 4.4), ease(t, 0.7, 1.4) - ease(t, 2.6, 3.5)]
  const beat = 0.02 * wave(t / 0.9)
  for (const [side, sign, share] of [['R', -1, right], ['L', 1, left]]) {
    const goal = at(sign * (0.2 + 0.03 * wave(t / 2.3)), top + 0.13 + beat * sign, 0.36 + 0.02 * wave(t / 1.7))
    const turn = turnOf(rig, `${side}Hand`)
    place(rig, side, rig.at(`${side}Hand`).lerp(goal, share), angles(-0.35 * share, 0, -sign * 0.5 * share).multiply(turn), 1)
  }
}

/** In this recording the elbows are on the table or below it, and the arms would go through the tables of the cafes. */
export const LEFT_OUT = 'dine_b'
const moves = (sex) => {
  const fit = FITS[sex]
  const calm = (name, fps) => ({ name, base: name, fps, shape: (rig) => lay(rig, fit) })
  const own = (name, duration, shape) => ({ name, base: 'dine_a', duration, fps: 12, shape: (rig, phase) => shape(rig, phase, fit) })
  return [calm('dine_a', 10), calm('dine_c', 15), own('sip', SIP.duration, sip), own('bite', BITE.duration, bite), own('dine-explain', TALK, explain)].map((move) => ({ ...move, age: 'grown', sex }))
}
export const DINING = [...moves('female'), ...moves('male')]
