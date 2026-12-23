const wave = (phase) => Math.sin(phase * Math.PI * 2)
const soft = (t) => t * t * (3 - 2 * t)

/**
 * The way of a snow shovel in one round, in the frame of the person: they push it ahead over the ground, lift the snow and throw it to
 * the left. `yaw` turns the shovel to the left, `reach` and `height` are the place of its edge, `slope` is the angle of the shaft,
 * `roll` tips the blade over, and `load` is the snow on it. `lean` and `sink` move the body.
 */
const ROUND = [
  { at: 0, yaw: 0, reach: 1.1, height: 0.012, slope: 0.86, roll: 0, load: 0, lean: 0.62, sink: 0.08, ahead: 0.03 },
  { at: 0.26, yaw: 0, reach: 1.43, height: 0.012, slope: 0.76, roll: 0, load: 1, lean: 0.78, sink: 0.13, ahead: 0.16 },
  { at: 0.37, yaw: 0.06, reach: 1.43, height: 0.2, slope: 0.52, roll: 0, load: 1, lean: 0.68, sink: 0.1, ahead: 0.09 },
  { at: 0.5, yaw: 0.36, reach: 1.51, height: 0.42, slope: 0.34, roll: 0, load: 1, lean: 0.58, sink: 0.05, ahead: 0.09 },
  { at: 0.58, yaw: 0.48, reach: 1.55, height: 0.5, slope: 0.32, roll: 1, load: 0.35, lean: 0.58, sink: 0.05, ahead: 0.08 },
  { at: 0.66, yaw: 0.46, reach: 1.53, height: 0.44, slope: 0.36, roll: 0.9, load: 0, lean: 0.57, sink: 0.05, ahead: 0.08 },
  { at: 0.86, yaw: 0.06, reach: 1.25, height: 0.14, slope: 0.84, roll: 0, load: 0, lean: 0.58, sink: 0.07, ahead: 0.05 },
]
/** The shovel stands on its edge in front of a person who has a rest. */
const REST = { yaw: 0.05, reach: 0.47, height: 0.012, slope: 1.4, roll: 0, load: 0 }
/** The places of the hands on the shaft, from the edge of the blade. */
const HOLDS = { shovel: { L: 1.02, R: 1.3 }, shovelRest: { L: 1, R: 1.22 } }
/** The end of the shaft is on the right of the person. */
const ASIDE = 0.14

const NAMES = Object.keys(ROUND[0])
function round(phase) {
  const t = ((phase % 1) + 1) % 1
  const k = ROUND.findLastIndex(({ at }) => at <= t)
  const [a, b] = [ROUND[k], ROUND[k + 1] ?? { ...ROUND[0], at: 1 }]
  const share = soft((t - a.at) / (b.at - a.at))
  return Object.fromEntries(NAMES.map((name) => [name, a[name] + (b[name] - a[name]) * share]))
}

/** The shovel at a phase of the clip `shovel` or `shovelRest`: its state, its `edge` and the direction `along` to the handle, in the frame of the person. */
export function shovelAt(clip, phase) {
  const state = clip === 'shovelRest' ? REST : round(phase)
  const { yaw, reach, height, slope } = state
  const [ax, az, sx, sz] = [Math.sin(yaw), Math.cos(yaw), Math.cos(yaw), -Math.sin(yaw)]
  const flat = Math.cos(slope)
  return { ...state, edge: [ax * reach, height, az * reach], along: [-ax * flat - sx * ASIDE, Math.sin(slope), -az * flat - sz * ASIDE] }
}

const KNUCKLES = ['Finger1', 'Finger11', 'Finger12', 'Finger3', 'Finger31', 'Finger32']

/** Closes both hands around the shaft. The middle of a closed hand is beside its wrist, so the arm goes to its place in several steps. */
function hold(rig, clip, phase) {
  const { edge, along } = shovelAt(clip, phase)
  const size = Math.hypot(...along)
  for (const [side, far] of Object.entries(HOLDS[clip])) {
    const goal = edge.map((v, i) => v + (along[i] / size) * far)
    const wrist = [...goal]
    rig.close(side)
    for (let step = 0; step < 5; step++) {
      rig.hand(side, wrist, clip === 'shovelRest' ? 0.35 : side === 'L' ? 0.7 : 1)
      const grip = [0, 0, 0]
      for (const name of KNUCKLES) rig.at(side + name).toArray().forEach((v, i) => { grip[i] += v / KNUCKLES.length })
      goal.forEach((v, i) => { wrist[i] += v - grip[i] })
    }
  }
}

function dig(rig, phase) {
  const { yaw, lean, sink, ahead } = round(phase)
  rig.move(0, -sink, ahead)
  rig.turn('Pelvis', { yaw: yaw * 0.25, pitch: lean * 0.3 })
  rig.turn('Spine', { yaw: yaw * 0.25, pitch: lean * 0.35 })
  rig.turn('Spine1', { yaw: yaw * 0.25, pitch: lean * 0.35 })
  rig.turn('Neck', { pitch: -lean * 0.45, yaw: yaw * 0.1 })
  rig.foot('L', [0.14, 0, 0.34], { yaw: 0.12 }, 0.12)
  rig.foot('R', [-0.15, 0, -0.2], { yaw: -0.35 }, -0.1)
  hold(rig, 'shovel', phase)
}

function rest(rig, phase) {
  rig.turn('Spine', { pitch: 0.1 })
  rig.turn('Neck', { yaw: 0.5 * wave(phase), pitch: -0.05 })
  hold(rig, 'shovelRest', phase)
}

export const SHOVELLING = [
  { name: 'shovel', sex: 'male', age: 'grown', base: 'idle_a', duration: 5.2, fps: 15, shape: dig },
  { name: 'shovelRest', sex: 'male', age: 'grown', base: 'idle_a', duration: 9, fps: 10, shape: rest },
]
