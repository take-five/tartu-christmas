// The recordings have nobody who talks while walking. This clip keeps the steps of a walk and lets the hands explain something.
const BASE = 'walk_a'
/** The movement of the hands takes this many double steps, because a shorter one would repeat too soon. */
const CYCLES = 6
/** Each gesture: the hand, the part of the clip from the start to the end, the place as in gestures.js, and how often the hand beats. */
const GESTURES = [
  ['R', 0.04, 0.4, [0.2, 0.7, 0.34], 3],
  ['L', 0.24, 0.52, [0.22, 0.66, 0.32], 2],
  ['R', 0.6, 0.86, [0.27, 0.74, 0.3], 2],
]
/** The share of a gesture in which the hand comes up, and in which it goes down again. */
const RISES = 0.3
const ADULT_EYE = 1.65

const soft = (v) => v * v * (3 - 2 * v)

function shape(rig, phase, eye) {
  const size = eye / ADULT_EYE
  for (const [side, from, to, [x, y, z], beats] of GESTURES) {
    const at = (phase - from) / (to - from)
    if (at <= 0 || at >= 1) continue
    const share = soft(Math.min(1, at / RISES, (1 - at) / RISES))
    const beat = Math.sin(at * beats * Math.PI * 2)
    const goal = [(side === 'L' ? x : -x) * size * (1 + 0.15 * beat), (y + 0.025 * beat) * eye, (z + 0.03 * Math.cos(at * beats * Math.PI * 2)) * size]
    const hand = rig.at(`${side}Hand`).toArray()
    rig.hand(side, goal.map((v, i) => hand[i] + (v - hand[i]) * share), 0.5)
  }
  rig.turn('Neck', { pitch: 0.03 * Math.sin(phase * Math.PI * 10), yaw: 0.04 * Math.sin(phase * Math.PI * 4) })
  rig.root.updateMatrixWorld(true)
}

/** The walk of a grown-up who talks: { name, base, cycles, shape }, see moves/index.js. */
export function talkingWalk({ age, eye, clips }) {
  if (age === 'child' || !clips[BASE]) return []
  return [{ name: 'walk-talk', base: BASE, cycles: CYCLES, fps: 20, shape: (rig, phase) => shape(rig, phase, eye) }]
}
