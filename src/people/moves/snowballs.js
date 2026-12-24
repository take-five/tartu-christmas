const soft = (t) => t * t * (3 - 2 * t)
const clamp = (t) => Math.max(0, Math.min(1, t))
/** The value of a list of [phase, value] at a phase. */
function along(list, phase) {
  const k = Math.max(0, list.findLastIndex(([at]) => at <= phase))
  const [[from, a], [to, b]] = [list[k], list[k + 1] ?? list[k]]
  const share = to > from ? soft(clamp((phase - from) / (to - from))) : 0
  return Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * share) : a + (b - a) * share
}

/** The share of the clip `throw` after which the ball leaves the hand, and that of `scoop` after which there is snow in the hands. */
export const [RELEASE, FULL] = [0.5, 0.42]
/** The share of `scoop` after which the ball is ready. */
export const PRESSED = 0.86
/** Where the ball leaves the right hand of a child who is 1.45 m tall: metres to the right, up and ahead. */
export const HAND = [0.17, 1.36, 0.36]

/** The hands of a child who stands. Each clip begins and ends with them, or clips.js would make it shorter to close its loop. */
const HANGS = [0.17, 0.72, 0.14]
const BEND = [[0, 0], [0.3, 1], [0.45, 1], [0.68, 0], [1, 0]]
const SCOOP = [[0, HANGS], [0.3, [0.13, 0.1, 0.38]], [0.45, [0.05, 0.1, 0.4]], [0.68, [0.045, 0.92, 0.27]], [PRESSED, [0.045, 0.95, 0.27]], [1, HANGS]]
/** The left arm points to the target while the right one goes back. */
const RIGHT = [[0, HANGS], [0.34, [0.36, 1.24, -0.2]], [RELEASE, HAND], [0.66, [-0.02, 0.86, 0.36]], [1, HANGS]]
const LEFT = [[0, HANGS], [0.34, [0.2, 1.12, 0.36]], [0.58, [0.25, 0.8, 0.02]], [1, HANGS]]
const TWIST = [[0, 0], [0.34, -0.6], [0.54, 0.4], [0.68, 0.35], [1, 0]]
const LEAN = [[0, 0], [0.34, -0.12], [0.56, 0.3], [0.7, 0.25], [1, 0]]
const DUCK = [[0, 0], [0.22, 1], [0.6, 1], [1, 0]]

/** The numbers are for a child who is 1.45 m tall. */
const sizeOf = (rig) => rig.at('Head').y / 1.25

function stand(rig, size, ahead = 0) {
  rig.foot('L', [0.12 * size, 0, ahead * size], { yaw: 0.15 }, 0.1)
  rig.foot('R', [-0.12 * size, 0, -ahead * size], { yaw: -0.25 }, -0.1)
}

function hands(rig, size, places, out) {
  for (const [side, [x, y, z]] of Object.entries(places)) rig.hand(side, [(side === 'L' ? x : -x) * size, y * size, z * size], out)
}

/** Bends down, takes snow with both hands and presses it to a ball. */
function scoop(rig, phase) {
  const size = sizeOf(rig)
  const bend = along(BEND, phase)
  rig.move(0, -0.32 * bend * size, -0.16 * bend * size)
  for (const name of ['Pelvis', 'Spine', 'Spine1']) rig.turn(name, { pitch: 0.42 * bend })
  rig.turn('Neck', { pitch: 0.12 * clamp(phase * 4) * clamp((1 - phase) * 6) - 0.5 * bend })
  stand(rig, size, 0.05)
  const [x, y, z] = along(SCOOP, phase)
  // The hands turn the ball between them.
  const press = phase > 0.66 && phase < PRESSED ? 0.018 * Math.sin(((phase - 0.66) / (PRESSED - 0.66)) * Math.PI * 4) : 0
  hands(rig, size, { L: [x, y + press, z], R: [x, y - press, z] }, 0.7)
}

function toss(rig, phase) {
  const size = sizeOf(rig)
  const [twist, lean] = [along(TWIST, phase), along(LEAN, phase)]
  rig.move(0, -0.03 * size, lean * 0.12 * size)
  rig.turn('Pelvis', { yaw: twist * 0.35 })
  rig.turn('Spine', { yaw: twist * 0.3, pitch: lean * 0.5 })
  rig.turn('Spine1', { yaw: twist * 0.35, pitch: lean * 0.5 })
  // The eyes stay on the target.
  rig.turn('Neck', { yaw: -twist * 0.8, pitch: -lean * 0.6 })
  stand(rig, size, 0.15)
  hands(rig, size, { L: along(LEFT, phase), R: along(RIGHT, phase) }, 1.1)
  if (phase < RELEASE || phase > 0.9) rig.close('R')
}

/** Makes themselves small, holds the arms before the face and laughs. */
function duck(rig, phase) {
  const size = sizeOf(rig)
  const low = along(DUCK, phase)
  const laugh = 0.012 * Math.sin(phase * 44) * low
  rig.move(0, (-0.2 * low + laugh) * size, -0.06 * low * size)
  for (const name of ['Pelvis', 'Spine', 'Spine1']) rig.turn(name, { pitch: 0.17 * low })
  rig.turn('Neck', { yaw: 0.45 * low, pitch: 0.2 * low })
  stand(rig, size, 0.06)
  const [x, y, z] = [0.17 - 0.09 * low, 0.72 + 0.36 * low, 0.14 + 0.2 * low]
  hands(rig, size, { L: [x, y + laugh, z], R: [x, y + 0.04 * low - laugh, z] }, 1)
}

export const SNOWBALLS = [
  { name: 'scoop', age: 'child', base: 'idle_a', duration: 2, shape: scoop },
  { name: 'throw', age: 'child', base: 'idle_a', duration: 1.15, fps: 20, shape: toss },
  { name: 'duck', age: 'child', base: 'idle_a', duration: 1.4, shape: duck },
]
