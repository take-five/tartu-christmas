import { AHEAD, BASE, CARRIED, HEAD, HEIGHTS, HELD, MIDDLE, PATS, PRESSED, PUSH, SCALE, onGround } from '../../scenes/snowman/sizes.js'

const wave = (phase) => Math.sin(phase * Math.PI * 2)
const soft = (t) => t * t * (3 - 2 * t)
const mix = (a, b, t) => a + (b - a) * t
const SIDES = [['L', 1], ['R', -1]]
/** The middle of an open hand is this far from the snow, because the fingers are bent around the ball. */
const GAP = 0.025
/** Fingers of a mitten bend a little around a ball. */
const [BENT, JOINTS] = [0.3, ['Finger1', 'Finger2', 'Finger3', 'Finger4']]
const PALM = ['Finger1', 'Finger11', 'Finger12', 'Finger3', 'Finger31', 'Finger32']

/** Lays an open hand with its middle at `goal`. The middle is beside the wrist, so the arm goes there in several steps. */
function lay(rig, side, goal, out) {
  for (const joint of JOINTS) for (const part of ['', 1]) rig.bones.get(`${side}${joint}${part}`)?.rotateZ(BENT)
  let wrist = goal
  for (let step = 0; step < 8; step++) {
    rig.hand(side, wrist, out)
    const middle = [0, 0, 0]
    for (const name of PALM) rig.at(side + name).toArray().forEach((v, i) => { middle[i] += v / PALM.length })
    // The next step starts from the real place of the wrist, because a goal that is too far away would run off.
    wrist = rig.at(`${side}Hand`).toArray().map((v, i) => v + goal[i] - middle[i])
  }
}

/** Both hands at the sides of a ball, a little behind its middle. They are `up` radians above its middle, and `turn` moves one up and one down. */
function around(rig, { radius, y, z }, { up: high = 0, turn = 0, out = 0.8 } = {}) {
  for (const [side, sign] of SIDES) {
    const [away, up] = [radius + GAP, turn * sign + high]
    lay(rig, side, [sign * away * Math.cos(up) * 0.93, y + away * Math.sin(up), z - away * 0.36], out)
  }
}

const lengthOf = (rig) => rig.at('LThigh').y

/** Kneels on the right knee. `down` goes from 0, standing, to 1. */
function kneel(rig, down, lean) {
  const leg = lengthOf(rig)
  rig.move(0, -0.46 * leg * down, -0.05 * leg * down)
  rig.turn('Pelvis', { pitch: lean * 0.3 })
  rig.turn('Spine', { pitch: lean * 0.35 })
  rig.turn('Spine1', { pitch: lean * 0.35 })
  rig.turn('Neck', { pitch: -lean * 0.25 })
  rig.foot('L', [0.14 * leg, 0, mix(0.02, 0.3, down) * leg], { yaw: 0.2 }, 0.25)
  rig.foot('R', [-0.13 * leg, 0.1 * leg * down, mix(0, -0.46, down) * leg], { yaw: -0.1, pitch: 1.15 * down }, -0.1)
}

/** How far a person bends down to a ball on the ground, and the angle of the hands below a ball that they hold, in radians. */
const [LOW, UNDER] = [1.35, -0.25]

/** Presses snow to a ball on the ground with both hands. */
const pack = (who, radius) => (rig, phase) => {
  const s = SCALE[who]
  kneel(rig, 1, LOW)
  // The hands go around the ball and press it from new sides.
  around(rig, { radius: radius / s + 0.008 * Math.abs(wave(phase * 2)), y: onGround(radius) / s + 0.01, z: PRESSED[who] / s }, { up: 0.75, turn: 0.35 * wave(phase) })
}

/** Seconds of two steps behind a rolling ball, and the speed of a grown-up, in m/s. */
const [STEPS, PACE] = [1.5, 0.4]
/** The share of the time that a foot is on the ground. */
const STANDS = 0.62

/** Walks bent behind a ball with both hands on it. */
const roll = (who, radius, pace) => (rig, phase) => {
  const s = SCALE[who]
  const leg = lengthOf(rig)
  const top = (onGround(radius) + radius) / s
  const low = Math.max(0, 0.6 * leg - top)
  rig.move(0.012 * wave(phase), -(0.16 + low * 0.45) * leg + 0.008 * wave(phase * 2), -0.12 * leg)
  const lean = 1.12 + low * 0.35
  rig.turn('Pelvis', { pitch: lean * 0.42, yaw: 0.05 * wave(phase) })
  rig.turn('Spine', { pitch: lean * 0.3 })
  rig.turn('Spine1', { pitch: lean * 0.28, yaw: -0.05 * wave(phase) })
  rig.turn('Neck', { pitch: -lean * 0.4 })
  const long = pace * STEPS * STANDS
  for (const [side, sign] of SIDES) {
    const t = (phase + (sign > 0 ? 0 : 0.5)) % 1
    const back = t < STANDS ? t / STANDS : 1 - soft((t - STANDS) / (1 - STANDS))
    const lift = t < STANDS ? 0 : Math.sin(((t - STANDS) / (1 - STANDS)) * Math.PI)
    rig.foot(side, [sign * 0.12 * leg, 0.07 * lift, long * (0.5 - back) - 0.02], { yaw: sign * 0.12, pitch: 0.45 * lift }, sign * 0.15)
    lay(rig, side, [sign * (PUSH.aside / s + 0.01), top * PUSH.up + GAP, AHEAD[who] / s - GAP * 0.5], 0.75)
  }
}

/** The share of the way up, for the body and for the ball that follows it. */
function heaved(phase) {
  const up = soft(1 - Math.abs(phase * 2 - 1))
  return { up, height: soft(Math.max(0, (up - 0.12) / 0.88)) }
}

/** The middle of the ball in the clip `heave`, in metres: its height, and how far it is ahead of the person. */
export function heaveAt(who, radius, phase) {
  const { height } = heaved(phase)
  // The ball goes up close to the body.
  return { y: mix(onGround(radius), CARRIED, height), ahead: mix(PRESSED[who], HELD, height) - 0.05 * Math.sin(height * Math.PI) }
}

/** Takes a ball from the ground at phase 0 and holds it at phase 0.5. The second half is the way back, because a clip ends as it begins. */
const heave = (who, radius) => (rig, phase) => {
  const s = SCALE[who]
  const { up, height } = heaved(phase)
  const { y, ahead } = heaveAt(who, radius, phase)
  kneel(rig, 1 - up, mix(LOW, 0.04, up))
  around(rig, { radius: radius / s, y: y / s, z: ahead / s }, { up: mix(0.75, UNDER, height) })
}

/** Stands with a ball in both hands, `y` metres above the ground. */
const hold = (who, radius, y) => (rig, phase) => {
  const s = SCALE[who]
  const lean = y < CARRIED ? 0.3 : 0.04
  rig.turn('Spine', { pitch: lean * 0.5 })
  rig.turn('Spine1', { pitch: lean * 0.5 + 0.006 * wave(phase) })
  rig.turn('Neck', { pitch: 0.2 - lean * 0.4 })
  around(rig, { radius: radius / s, y: y / s, z: HELD / s }, { up: UNDER })
}

/** Walks with a ball in both hands. */
const carry = (who, radius) => (rig) => {
  const s = SCALE[who]
  rig.turn('Neck', { pitch: 0.1 })
  around(rig, { radius: radius / s, y: CARRIED / s, z: HELD / s }, { up: UNDER })
}

/** Metres from the axis of the snowman to its surface at a height. */
export function girthAt(y) {
  const balls = [[HEIGHTS.base, BASE.full], [HEIGHTS.middle, MIDDLE.full], [HEIGHTS.head, HEAD.full]]
  return Math.max(...balls.map(([middle, r]) => Math.sqrt(Math.max(0, r * r - (y - middle) ** 2))))
}

/** Presses snow into the joint between two balls, with one hand after the other. */
const pat = (who, y) => (rig, phase) => {
  const s = SCALE[who]
  const lean = Math.max(0.12, 0.95 - (y / s) * 0.75)
  rig.move(0, -0.05 * lean, -0.1 * lean)
  for (const name of ['Pelvis', 'Spine', 'Spine1']) rig.turn(name, { pitch: lean / 3 })
  rig.turn('Neck', { pitch: 0.2 - lean * 0.3, yaw: 0.05 * wave(phase) })
  const leg = lengthOf(rig)
  for (const [side, sign] of SIDES) {
    rig.foot(side, [sign * 0.13 * leg, 0, sign * 0.05], { yaw: sign * 0.2 }, sign * 0.1)
    const lift = Math.max(0, wave(phase * 3 + (sign > 0 ? 0 : 0.5)))
    const [high, aside] = [y + sign * 0.03 + 0.02 * wave(phase), sign * 0.1]
    const near = Math.sqrt(Math.max(0, girthAt(high) ** 2 - aside ** 2))
    lay(rig, side, [aside / s, high / s, (PATS[who] - near - GAP - 0.045 * lift) / s], 0.8)
  }
}

/** Both arms go around the snowman from behind, to put a twig into each side. */
const armsOn = (who) => (rig) => {
  const s = SCALE[who]
  rig.turn('Spine', { pitch: 0.2 })
  rig.turn('Spine1', { pitch: 0.15 })
  for (const [side, sign] of SIDES) rig.grip(side, [(sign * (MIDDLE.full + 0.06)) / s, (HEIGHTS.middle + 0.08) / s, (HELD + 0.02) / s], 1.2)
}

/** Puts something small into the face of the snowman with the right hand. */
const reach = (who) => (rig) => {
  const s = SCALE[who]
  rig.turn('Neck', { pitch: -0.12 })
  rig.move(0, 0, 0.03)
  rig.turn('Spine', { pitch: 0.1 })
  rig.grip('R', [-0.03 / s, HEIGHTS.head / s, (PATS[who] - HEAD.full - 0.03) / s], 0.8)
}

const FAMILY = {
  father: { sex: 'male', age: 'grown' },
  mother: { sex: 'female', age: 'grown' },
  girl: { sex: 'female', age: 'child' },
  boy: { sex: 'male', age: 'child' },
}
const still = (who, name, shape, duration = 2.4) => ({ name, ...FAMILY[who], base: 'idle_a', duration, fps: 10, shape })
const rolls = (who, ball) => {
  const pace = PACE * (who === 'girl' ? 0.8 : 1)
  return [['rollSmall', ball.rolls], ['rollLarge', ball.full]].map(([name, radius]) => ({ name, ...FAMILY[who], base: 'idle_a', duration: STEPS, speed: pace / SCALE[who], fps: 16, shape: roll(who, radius, pace / SCALE[who]) }))
}

/** The motions of the family that builds a snowman. Each age and sex has the sizes of one member of the family. */
export const SNOWMAN = [
  still('father', 'packSmall', pack('father', BASE.first)),
  still('father', 'packLarge', pack('father', BASE.rolls)),
  ...rolls('father', BASE),
  still('father', 'heave', heave('father', MIDDLE.full), 5),
  still('father', 'hold', hold('father', MIDDLE.full, CARRIED)),
  still('father', 'putOn', hold('father', MIDDLE.full, HEIGHTS.middle)),
  { name: 'carryBall', ...FAMILY.father, base: 'walk_a', fps: 20, shape: carry('father', MIDDLE.full) },
  still('father', 'armsOn', armsOn('father')),
  still('father', 'pat', pat('father', HEIGHTS.base + 0.29)),
  still('mother', 'packSmall', pack('mother', HEAD.first)),
  still('mother', 'packLarge', pack('mother', HEAD.full)),
  still('mother', 'heave', heave('mother', HEAD.full), 5),
  still('mother', 'hold', hold('mother', HEAD.full, CARRIED)),
  still('mother', 'putOn', hold('mother', HEAD.full, HEIGHTS.head)),
  { name: 'carryBall', ...FAMILY.mother, base: 'walk_slow', fps: 20, shape: carry('mother', HEAD.full) },
  still('mother', 'pat', pat('mother', HEIGHTS.head - 0.14)),
  still('girl', 'packSmall', pack('girl', MIDDLE.first)),
  still('girl', 'packLarge', pack('girl', MIDDLE.rolls)),
  ...rolls('girl', MIDDLE),
  still('girl', 'pat', pat('girl', HEIGHTS.middle - 0.02)),
  still('girl', 'reach', reach('girl')),
  still('boy', 'pat', pat('boy', HEIGHTS.base + 0.12)),
]
