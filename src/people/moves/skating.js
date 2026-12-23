const { sin, cos, PI } = Math
const wave = (phase) => sin(phase * PI * 2)

/**
 * The way of one foot through a stroke, from the moment when it meets the ice: it carries the body, pushes to the
 * side and back, and comes home behind the other foot. Metres and radians, with x towards the outer side.
 */
const STROKE = [
  { at: 0, x: 0.08, y: 0, z: 0.06, yaw: 0.04, pitch: 0, roll: 0 },
  { at: 0.2, x: 0.05, y: 0, z: 0.02, yaw: 0, pitch: 0, roll: 0.05 },
  { at: 0.42, x: 0.09, y: 0, z: -0.03, yaw: 0.22, pitch: 0, roll: -0.1 },
  { at: 0.55, x: 0.27, y: 0, z: -0.14, yaw: 0.5, pitch: 0, roll: -0.3 },
  { at: 0.66, x: 0.43, y: 0.01, z: -0.31, yaw: 0.58, pitch: 0.08, roll: -0.38 },
  { at: 0.76, x: 0.36, y: 0.12, z: -0.42, yaw: 0.38, pitch: 0.42, roll: -0.2 },
  { at: 0.88, x: 0.14, y: 0.11, z: -0.24, yaw: 0.12, pitch: 0.26, roll: 0 },
]
const PARTS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll']

/** A smooth way through the points of a stroke that ends where it starts. */
export function footAt(phase) {
  const n = STROKE.length
  const p = phase - Math.floor(phase)
  const i = STROKE.findLastIndex(({ at }) => at <= p)
  const point = (k) => ({ ...STROKE[(k + n) % n], at: STROKE[(k + n) % n].at + Math.floor(k / n) })
  const [before, a, b, after] = [i - 1, i, i + 1, i + 2].map(point)
  const span = b.at - a.at
  const t = (p - a.at) / span
  const foot = Object.fromEntries(PARTS.map((part) => {
    const [from, to] = [((b[part] - before[part]) / (b.at - before.at)) * span, ((after[part] - a[part]) / (after.at - a.at)) * span]
    return [part, (2 * t ** 3 - 3 * t ** 2 + 1) * a[part] + (t ** 3 - 2 * t ** 2 + t) * from + (3 * t ** 2 - 2 * t ** 3) * b[part] + (t ** 3 - t ** 2) * to]
  }))
  return { ...foot, y: Math.max(0, foot.y) }
}

/** `sizes` has the length of the legs, because children take shorter strokes. `reach` is the share of the full stroke. */
function stroke(rig, phase, { reach = 1, bend = 0.045, lean = 0.26, arms = 1 } = {}) {
  const size = rig.at('LThigh').y / 0.92
  // The left foot carries the body in the first half, and the body leans over the foot that carries it.
  const over = wave(phase)
  rig.move(0.065 * over * size, -(bend + 0.014 * cos(phase * PI * 4)) * size, -0.04 * size)
  rig.turn('Pelvis', { yaw: -0.09 * over, roll: 0.05 * over, pitch: 0.06 })
  rig.turn('Spine', { pitch: lean * 0.5, yaw: 0.06 * over, roll: -0.03 * over })
  rig.turn('Spine1', { pitch: lean * 0.35, yaw: 0.07 * over })
  rig.turn('Neck', { pitch: -lean * 0.75, yaw: -0.05 * over })
  for (const [side, sign, start] of [['L', 1, 0], ['R', -1, 0.5]]) {
    const { x, y, z, yaw, pitch, roll } = footAt(phase - start)
    rig.foot(side, [sign * (0.05 + (x - 0.05) * reach) * size, y * reach * size, z * reach * size], { yaw: sign * yaw * reach, pitch: pitch * reach, roll: sign * roll * reach })
    // The arm swings forward while the leg on its side pushes back.
    const swing = -over * sign * arms
    rig.turn(`${side}UpperArm`, { pitch: -0.42 * swing - 0.02, roll: sign * (0.2 + 0.1 * Math.abs(swing)) })
    rig.turn(`${side}Forearm`, { pitch: -0.5 - 0.22 * swing })
  }
}

/** Both blades stay on the ice, with one foot a little ahead. */
function glide(rig, phase) {
  const size = rig.at('LThigh').y / 0.92
  const sway = wave(phase)
  rig.move(0.02 * sway * size, (-0.12 + 0.006 * wave(phase * 2)) * size, -0.09 * size)
  rig.turn('Spine', { pitch: 0.24, roll: -0.03 * sway })
  rig.turn('Neck', { pitch: -0.18, yaw: 0.12 * wave(phase + 0.2) })
  rig.foot('L', [0.1 * size, 0, 0.1 * size], { yaw: 0.05 })
  rig.foot('R', [-0.1 * size, 0, -0.08 * size], { yaw: -0.05 })
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    rig.turn(`${side}UpperArm`, { pitch: -0.12 + 0.05 * sway * sign, roll: sign * (0.34 + 0.05 * sway) })
    rig.turn(`${side}Forearm`, { pitch: -0.4 })
  }
}

/** A beginner holds the rail of the boards with both hands. The rail is 0.93 m above the ice. */
function cling(rig, phase) {
  const size = rig.at('LThigh').y / 0.92
  const sway = wave(phase)
  rig.move(0.02 * sway, -0.14 * size, -0.19 * size)
  rig.turn('Spine', { pitch: 0.3 })
  rig.turn('Neck', { pitch: -0.2, yaw: 0.2 * wave(phase + 0.3) })
  rig.foot('L', [0.13 * size, 0, 0.03 * sway - 0.05], { yaw: 0.35 })
  rig.foot('R', [-0.13 * size, 0, -0.03 * sway - 0.05], { yaw: -0.35 })
  for (const [side, sign] of [['L', 1], ['R', -1]]) rig.hand(side, [sign * 0.2, 0.9, 0.33], 0.8)
}

export const SKATING = [
  { name: 'skate_a', base: 'idle_a', duration: 2.1, shape: (rig, phase) => stroke(rig, phase) },
  { name: 'skate_b', base: 'idle_a', duration: 2.4, shape: (rig, phase) => stroke(rig, phase, { reach: 0.8, lean: 0.16, arms: 0.6 }) },
  { name: 'glide', base: 'idle_a', duration: 3.6, shape: glide },
  { name: 'cling', base: 'idle_a', duration: 4.2, shape: cling },
]
