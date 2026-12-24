import { WHEEL } from '../../tractor/size.js'

const wave = (phase) => Math.sin(phase * Math.PI * 2)
/** The joint of the hip is this far above the cushion, and a little behind the middle of the person. */
const [HIP, BACK] = [0.1, -0.02]
/** Height of the cushion above the floor of the cab. */
export const CUSHION = 0.42
/** Where the hands hold the wheel, as an angle from its side upwards. */
const HOLD = 0.35

/** The place of a hand with a rein, in metres from the middle, above the seat and forward, and how far the hands give way to the horse. */
const [REIN, GIVES] = [[0.075, 0.28, 0.36], 0.012]
/** The sloping board for the feet: height below the seat, metres forward, and its slope. */
const BOARD = { y: -0.335, z: 0.38, slope: 0.33 }

/** Sits on the box of a carriage with a rein in each hand, and the hands lie in front of the belly. */
const holdReins = (seat) => (rig, phase) => {
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    rig.foot(side, [sign * 0.12, seat + BOARD.y, BOARD.z], { yaw: sign * 0.12, pitch: -BOARD.slope }, sign * 0.1)
    const [x, y, z] = REIN
    rig.grip(side, [sign * x, seat + y + 0.004 * wave(phase), z + GIVES * wave(phase * 2 + 0.1 * sign)], 0.45)
  }
}

/** Sits in the cab of a small tractor with both hands on the wheel, and looks at the brush and at the people on both sides. */
function drive(rig, phase) {
  const hip = rig.at('LThigh')
  rig.move(-(hip.x + rig.at('RThigh').x) / 2, CUSHION + HIP - hip.y, BACK - hip.z)
  rig.turn('Spine', { pitch: 0.06 })
  rig.turn('Spine1', { pitch: 0.05 + 0.01 * wave(phase * 3) })
  rig.turn('Neck', { pitch: 0.12, yaw: 0.4 * wave(phase) ** 3 })
  for (const [side, sign] of [['L', 1], ['R', -1]]) {
    rig.foot(side, [sign * 0.13, 0.02, 0.4], { yaw: sign * 0.1, pitch: -0.15 }, sign * 0.12)
    const up = Math.sin(HOLD) * WHEEL.radius
    rig.grip(side, [sign * Math.cos(HOLD) * WHEEL.radius, WHEEL.y + up * Math.cos(WHEEL.tilt), WHEEL.z + up * Math.sin(WHEEL.tilt)], 0.35)
  }
}

/** Height of the seat of a man in the recording `sit`, as `seat_height` in manifest.json. */
const SEAT = 0.523

export const DRIVING = [
  { name: 'drive', sex: 'male', age: 'grown', base: 'idle_a', duration: 12, fps: 10, shape: drive },
  { name: 'reins', sex: 'male', age: 'grown', base: 'sit', shape: holdReins(SEAT) },
]
