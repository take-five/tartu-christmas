const wave = (phase) => Math.sin(phase * Math.PI * 2)

/** The joint of the hip is this far above the seat. */
const HIP = 0.08

/** Sits on a sled whose seat is `seat` metres above the snow. */
function sit(rig, phase, { seat, feet, soles, hands, lean }) {
  const hip = rig.at('LThigh')
  const shake = wave(phase * 3)
  rig.move(0, seat + HIP - hip.y + 0.006 * shake, -0.16 - hip.z)
  rig.turn('Pelvis', { pitch: -0.2 })
  rig.turn('Spine', { pitch: lean + 0.2, roll: 0.04 * wave(phase) })
  rig.turn('Spine1', { pitch: 0.06 + 0.02 * shake })
  rig.turn('Neck', { pitch: -lean, yaw: 0.1 * wave(phase + 0.1) })
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    rig.foot(side, [sign * feet[0], feet[1], feet[2]], { pitch: soles, yaw: sign * 0.12 }, sign * 0.25)
    rig.hand(side, [sign * hands[0], hands[1], hands[2]], 0.9)
  }
}

/** Walks up the hill with the rope of a sled in the right hand. */
function pull(rig) {
  const size = rig.at('Head').y / 1.35
  // The legs hang on "Spine", so only the bones above it lean.
  rig.turn('Spine1', { pitch: 0.16 })
  rig.turn('Neck', { pitch: -0.1 })
  const hip = rig.at('RThigh')
  rig.hand('R', [hip.x - 0.12 * size, hip.y + 0.02, hip.z - 0.3 * size], 0.3)
}

/** Only children ride. The seats are those of the sleds in kassitoome/sleds.js. */
export const SEATS = { high: 0.29, low: 0.07 }
export const SLEDDING = [
  { name: 'rideHigh', age: 'child', base: 'idle_a', duration: 2.4, shape: (rig, phase) => sit(rig, phase, { seat: SEATS.high, feet: [0.13, 0.12, 0.4], soles: -0.25, hands: [0.13, 0.52, 0.2], lean: -0.06 }) },
  { name: 'rideLow', age: 'child', base: 'idle_a', duration: 2.4, shape: (rig, phase) => sit(rig, phase, { seat: SEATS.low, feet: [0.13, 0.13, 0.45], soles: -0.5, hands: [0.13, 0.36, 0.2], lean: -0.1 }) },
  { name: 'pull', age: 'child', base: 'walk_slow', fps: 30, shape: pull },
]
