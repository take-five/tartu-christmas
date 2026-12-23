const wave = (phase) => Math.sin(phase * Math.PI * 2)
/** Goes from 0 to 1 and back between two phases, with soft ends. `hold` is the share of the time at 1. */
const between = (phase, from, to, hold = 0.4) => {
  const t = (phase - from) / (to - from)
  if (t <= 0 || t >= 1) return 0
  const up = Math.min(1, Math.min(t, 1 - t) / ((1 - hold) / 2))
  return up * up * (3 - 2 * up)
}

/** The joint of the hip is this far above the cushion. */
const HIP = 0.1
/** The box is under the hips, which are a little behind the middle of the person. */
const BACK = -0.02
const [SEAT, FEET, KNEES] = [0.4, [0.2, 0.46], 0.28]

/** Sits on a box, moves a short rod up and down with the right hand and drinks from a cup in the left hand. */
function fish(rig, phase) {
  const hip = rig.at('LThigh')
  rig.move(-(hip.x + rig.at('RThigh').x) / 2, SEAT + HIP - hip.y, BACK - hip.z)
  const sip = between(phase, 0.55, 0.78)
  rig.turn('Spine', { pitch: 0.2 - 0.08 * sip, roll: 0.012 * wave(phase) })
  rig.turn('Spine1', { pitch: 0.1 + 0.012 * wave(phase * 3) })
  // The head looks at the hole, and sometimes at the river.
  const away = between(phase, 0.28, 0.5)
  rig.turn('Neck', { pitch: 0.24 - 0.3 * Math.max(away, sip), yaw: 0.45 * away })
  for (const [side, sign] of [['L', 1], ['R', -1]]) rig.foot(side, [sign * FEET[0], 0, FEET[1]], { yaw: sign * 0.2 }, sign * KNEES)
  // Two short pulls, then a rest.
  const pull = 0.055 * Math.max(between(phase, 0.04, 0.11), between(phase, 0.13, 0.2), between(phase, 0.86, 0.94))
  rig.hand('R', [-0.17, SEAT + 0.3 + pull, 0.32 - pull * 0.3], 0.9)
  const head = rig.at('Head')
  const rest = [0.2, SEAT + 0.29, 0.3]
  const mouth = [head.x + 0.13, head.y - 0.05, head.z + 0.17]
  rig.hand('L', rest.map((v, i) => v + (mouth[i] - v) * sip), 0.9)
  rig.close('L')
  rig.close('R')
}

export const FISHING = [{ name: 'fish', sex: 'male', age: 'grown', base: 'idle_a', duration: 15, fps: 10, shape: fish }]
export const sipAt = (phase) => between(phase, 0.55, 0.78)
