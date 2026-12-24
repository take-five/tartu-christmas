import { closeHand } from './gestures.js'

// The clips for people who carry a light through the evening. The hands stay at one place in front of the body, so the material of the people
// knows where the flame is and can light the face, the gloves and the coat without a real lamp.
/** The places below are for somebody with eyes at this height, in metres. */
export const ADULT_EYE = 1.65
const wave = (phase) => Math.sin(phase * Math.PI * 2)

/** Places from the body of somebody with eyes at 1.65 m, as [left, up, forward] in metres. `flame` is the light, and `fist` the hand that holds it. */
export const CANDLE = { fist: [-0.045, 1.13, 0.3], flame: [-0.045, 1.255, 0.3] }
export const LANTERN = { fist: [-0.3, 0.86, 0.17], flame: [-0.3, 0.62, 0.17] }
/** The other hand keeps the wind from the flame. */
const SHIELD = [0.075, 1.2, 0.335]

const sized = (eye) => ([x, y, z]) => [x, y, z].map((v) => (v * eye) / ADULT_EYE)

const SHAPES = {
  candle: (rig, phase, at) => {
    rig.turn('Neck', { pitch: 0.06 })
    rig.grip('R', at(CANDLE.fist), 0.5)
    const [x, y, z] = SHIELD
    rig.hand('L', at([x + 0.03, y - 0.07 + 0.004 * wave(phase), z - 0.045]), 0.55)
  },
  lantern: (rig, phase, at) => {
    rig.grip('R', at(LANTERN.fist), 0.35)
    closeHand(rig, 'L')
  },
}
const STAND = 'idle_a'

/** The moves of a character with a light: { name, base, shape }, like heldMoves() in holds.js. */
export function lightMoves({ age, sex, eye, clips }) {
  const walk = age !== 'child' && sex === 'female' ? 'walk_slow' : 'walk_a'
  if (!clips[walk] || !clips[STAND]) return []
  const at = sized(eye)
  return Object.entries(SHAPES).flatMap(([light, shape]) => [['walk', walk], ['idle', STAND]].map(([act, base]) => ({
    name: `${act}-${light}`, base,
    shape(rig, phase) {
      shape(rig, phase, at)
      rig.root.updateMatrixWorld(true)
    },
  })))
}
