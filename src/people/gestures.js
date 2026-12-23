// Poses of the arms that the recordings do not have. A place of a hand is [out from the middle, up, forward]. Upwards 1 is the height of the eyes,
// and the two other numbers are metres on a grown-up. `out` moves the elbow to the side, and `closed` lists the hands that hold something.
const wave = (phase) => Math.sin(phase * Math.PI * 2)

const RIGHT_WAVES = (phase) => [0.33 + 0.06 * wave(phase * 4), 1.03, 0.16]
/** The left hand is on the neck of a sack that stands on the ground. */
const ON_SACK = [0.47, 0.56, 0.1]

const GESTURES = {
  adult: {
    /** Holds a phone or a camera in front of the face with both hands. */
    photo: { hands: () => ({ L: [0.125, 0.94, 0.3], R: [0.125, 0.94, 0.3] }), out: 1.1, closed: 'LR', nod: 0.05 },
    /** Holds something out to another person with the right hand. */
    give: { hands: (phase) => ({ R: [0.13, 0.77 + 0.008 * wave(phase), 0.4] }), out: 0.4, closed: 'R' },
    /** Looks at something small in the right hand. */
    look: { hands: () => ({ R: [0.06, 0.76, 0.27] }), out: 0.7, closed: 'R', nod: 0.4 },
    wave: { hands: (phase) => ({ R: RIGHT_WAVES(phase) }), out: 1.6, closed: '' },
    sack: { sex: 'male', hands: () => ({ L: ON_SACK }), out: 0.8, closed: 'L' },
    sackWave: { sex: 'male', hands: (phase) => ({ L: ON_SACK, R: RIGHT_WAVES(phase) }), out: 1.2, closed: 'L' },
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

function pose(rig, phase, eye, { hands, out, closed, nod = 0 }) {
  if (nod) rig.turn('Neck', { pitch: nod })
  const size = eye / ADULT_EYE
  for (const [side, [x, y, z]] of Object.entries(hands(phase))) rig.hand(side, [(side === 'L' ? x : -x) * size, y * eye, z * size], out)
  for (const side of closed) closeHand(rig, side)
  rig.root.updateMatrixWorld(true)
}

/** The gestures of a character: { name, base, shape }, see moves/index.js. The legs and the back keep the recorded pose. */
export function gesturesOf({ age, sex, eye, clips }) {
  if (!clips[STAND]) return []
  const known = Object.entries(GESTURES[age === 'child' ? 'child' : 'adult']).filter(([, gesture]) => (gesture.sex ?? sex) === sex)
  return known.map(([name, gesture]) => ({ name: `pose-${name}`, base: STAND, shape: (rig, phase) => pose(rig, phase, eye, gesture) }))
}
