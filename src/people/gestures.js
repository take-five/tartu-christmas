import { BRASS } from './brassGestures.js'
import { VIOLINIST } from './musicGestures.js'

// Poses of the arms that the recordings do not have. A place of a hand is [out from the middle, up, forward]. Upwards 1 is the height of the eyes,
// and the two other numbers are metres on a grown-up. `out` moves the elbow to the side, and `closed` lists the hands that hold something.
// `hands` are the places of the wrists. `grips` are those of the middles of closed hands, for a hand that has to meet something exactly.
// `nod` lowers the face, in radians. `sees` is the direction of a face that looks at one thing: [to the left, down].
const wave = (phase) => Math.sin(phase * Math.PI * 2)

const RIGHT_WAVES = (phase) => [0.33 + 0.06 * wave(phase * 4), 1.03, 0.16]
/** The left hand is on the neck of a sack that stands on the ground. */
const ON_SACK = [0.47, 0.56, 0.1]
/** Two people hold hands: the left hand of one and the right hand of the other are this far from the middle of each body. */
const [HIS, HERS] = [[0.31, 0.51, 0.02], [0.31, 0.52, 0.075]]
const GIVES = (phase) => [0.13, 0.77 + 0.008 * wave(phase), 0.4]
const LOOKS = [0.06, 0.76, 0.27]
/** The man holds the phone between the two, and nearer to the woman than for himself. */
const SHOWS = [-0.08, 0.76, 0.3]
/** The bride and the groom hold hands at one point between them. They stand 0.8 m apart and are turned to each other, see groups/wedding.js. */
const [GROOM, BRIDE] = [[0.346, 0.513, 0.138], [0.383, 0.553, 0.118]]
const FLOWERS = (phase) => [0.03, 0.6 + 0.004 * wave(phase), 0.28]

/** The right hand holds up a stick with a flag. */
const HOLDS_UP = [0.27, 0.9, 0.22]

const GESTURES = {
  adult: {
    /** Holds a phone or a camera in front of the face with both hands. */
    photo: { hands: () => ({ L: [0.125, 0.94, 0.3], R: [0.125, 0.94, 0.3] }), out: 1.1, closed: 'LR', nod: 0.05 },
    /** Holds something out to another person with the right hand. */
    give: { hands: (phase) => ({ R: GIVES(phase) }), out: 0.4, closed: 'R' },
    /** Looks at something small in the right hand. */
    look: { hands: () => ({ R: LOOKS }), out: 0.7, closed: 'R', nod: 0.4 },
    wave: { hands: (phase) => ({ R: RIGHT_WAVES(phase) }), out: 1.6, closed: '' },
    sack: { sex: 'male', hands: () => ({ L: ON_SACK }), out: 0.8, closed: 'L' },
    sackWave: { sex: 'male', hands: (phase) => ({ L: ON_SACK, R: RIGHT_WAVES(phase) }), out: 1.2, closed: 'L' },
    flag: { sex: 'male', hands: () => ({ R: HOLDS_UP }), out: 0.8, closed: 'R' },
    /** The other hand moves while the person explains something. */
    flagTalk: { sex: 'male', hands: (phase) => ({ R: HOLDS_UP, L: [0.26 + 0.05 * wave(phase), 0.7 + 0.03 * wave(phase * 2), 0.3] }), out: 0.8, closed: 'R' },
    pair: { sex: 'male', hands: () => ({ L: HIS }), out: 0.5, closed: 'L' },
    pairGive: { sex: 'male', hands: (phase) => ({ L: HIS, R: GIVES(phase) }), out: 0.5, closed: 'LR' },
    pairLook: { sex: 'male', hands: () => ({ L: HIS, R: SHOWS }), out: 0.6, closed: 'LR', sees: [0.52, 0.68] },
    pairWave: { sex: 'male', hands: (phase) => ({ L: HIS, R: RIGHT_WAVES(phase) }), out: 1.2, closed: 'L' },
    paired: { sex: 'female', hands: () => ({ R: HERS }), out: 0.5, closed: 'R' },
    pairedLook: { sex: 'female', hands: () => ({ R: HERS }), out: 0.5, closed: 'R', sees: [-1, 0.38] },
    groom: { sex: 'male', grips: () => ({ R: GROOM }), out: 0.4 },
    bride: { sex: 'female', grips: (phase) => ({ L: BRIDE, R: FLOWERS(phase) }), out: 0.5 },
  },
  child: {
    wave: { hands: (phase) => ({ R: [0.27 + 0.06 * wave(phase * 5), 1.04, 0.13] }), out: 1.6, closed: '' },
  },
}
const [ADULT_EYE, STAND] = [1.65, 'idle_a']
const [CLOSED, THUMB] = [1.05, 0.35]
const FINGERS = [1, 2, 3, 4].flatMap((finger) => ['', 1, 2].map((joint) => `Finger${finger}${joint}`))

/** Closes a hand around something. */
export function closeHand({ bones }, side) {
  for (const name of FINGERS) bones.get(side + name)?.rotateZ(CLOSED)
  for (const joint of ['', 1, 2]) bones.get(`${side}Finger0${joint}`)?.rotateZ(THUMB)
}

/** The parts of the body that turn when somebody looks to the side, and their shares. */
const ASIDE = Object.entries({ Spine1: 0.25, Neck: 0.4, Head: 0.35 })
/** This share of the recorded movement of the head goes away while somebody looks at one thing. */
const CALM = 0.8

function lookAt(rig, [left, down]) {
  const { yaw, pitch } = rig.facing()
  // The nod comes first, because it would tilt a head that is already turned.
  rig.turn('Neck', { pitch: (down - pitch) * CALM })
  for (const [name, share] of ASIDE) rig.turn(name, { yaw: (left - yaw) * CALM * share })
}

function pose(rig, phase, eye, { hands, grips, out, closed = '', nod = 0, sees }) {
  if (nod) rig.turn('Neck', { pitch: nod })
  if (sees) lookAt(rig, sees)
  const size = eye / ADULT_EYE
  const at = (side, [x, y, z]) => [(side === 'L' ? x : -x) * size, y * eye, z * size]
  for (const [side, place] of Object.entries(hands?.(phase) ?? {})) rig.hand(side, at(side, place), out)
  for (const [side, place] of Object.entries(grips?.(phase) ?? {})) rig.grip(side, at(side, place), out)
  for (const side of closed) closeHand(rig, side)
  rig.root.updateMatrixWorld(true)
}

/** The gestures of a character: { name, base, shape }, see moves/index.js. The legs and the back keep the recorded pose. `music` has those of the grown-ups who make music in this world. */
export function gesturesOf({ age, sex, eye, clips }, music = { ...VIOLINIST, ...BRASS }) {
  if (!clips[STAND]) return []
  const known = Object.entries(age === 'child' ? GESTURES.child : { ...GESTURES.adult, ...music }).filter(([, gesture]) => (gesture.sex ?? sex) === sex)
  const shapeOf = (gesture) => (rig, phase) => (gesture.shape ? gesture.shape(rig, phase, eye) : pose(rig, phase, eye, gesture))
  return known.map(([name, gesture]) => ({ name: `pose-${name}`, base: STAND, isStill: gesture.isStill, shape: shapeOf(gesture) }))
}
