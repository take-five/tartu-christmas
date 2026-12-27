/*
 * What the two students do on the ice. All numbers of a pose are for a doll that faces +z, with its left hand towards +x.
 * The pair moves along +z, and +x is the side of the visitors. Heights are in metres above the ice.
 */

export const smooth = (a, b, t) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
const { sin, cos, PI, abs, max, exp } = Math

/** The middle numbers: the doll stands still and looks ahead. */
export const STAND = {
  x: 0, z: 0, yaw: 0, up: 0,
  /** Lean ahead, to the side and turn of the body, and its height as a share of the usual one. */
  pitch: 0, roll: 0, twist: 0, squash: 1,
  /** The head: down, to the left, and to the side. */
  nod: 0, look: 0, tilt: 0,
  gaze: [0, 0],
  right: [-0.5, 0.85, 0.1], left: [0.5, 0.85, 0.1],
  /** How much the hand between the two holds the hand of the other. */
  hold: 0,
  rightFoot: [-0.17, 0, 0, 0], leftFoot: [0.17, 0, 0, 0],
  lid: 0.12, smile: 1, oh: 0, brow: 0, dizzy: 0,
}

const mixed = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k)
/** A pose between two poses. */
export const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map((name) => [name, mixed(a[name], b[name], k)]))

/** Strokes of a good skater: one foot glides while the other pushes to the side and back. */
function stride(phase, reach) {
  const push = [max(0, sin(phase)), max(0, -sin(phase))]
  const [left, right] = push.map((p) => [0.13 + 0.42 * p * reach, 0.2 * p * p * reach, -0.5 * p * reach, 0.7 * p * reach])
  return { leftFoot: left, rightFoot: [-right[0], ...right.slice(1)] }
}

function glide(t) {
  const s = t * 4.2
  const glance = smooth(2.2, 2.5, t % 4.6) * (1 - smooth(3.4, 3.8, t % 4.6))
  // He loses his balance again and again, and saves himself.
  const scare = smooth(2.4, 2.7, t % 4.6) * (1 - smooth(3.5, 3.9, t % 4.6))
  const wobble = sin(t * 9) * (0.25 + scare)
  return {
    her: {
      ...STAND, x: 0.55, z: 0.42, pitch: 0.16, roll: 0.17 * sin(s), twist: 0.2 * sin(s), squash: 1 + 0.06 * cos(s * 2),
      look: 0.95 * (1 - glance) - 0.7 * glance, nod: -0.08, tilt: 0.12 * sin(s) + 0.1 * glance, gaze: [-0.6 * glance + 0.35 * (1 - glance), 0.1 * glance],
      left: [0.72, 0.95 + 0.12 * sin(s), -0.1 - 0.35 * sin(s)], hold: 1, ...stride(s, 1), smile: 1.15, brow: 0.25,
    },
    him: {
      ...STAND, x: -0.5, z: -0.3, pitch: 0.12 + 0.3 * scare * sin(t * 5), roll: -0.1 * sin(s) + 0.14 * wobble, twist: 0.1 * wobble, squash: 1 - 0.05 * scare + 0.03 * cos(s * 2),
      look: 0.95, nod: 0.02 + 0.25 * scare, tilt: -0.1 * wobble, gaze: [0.7, -0.5 * scare],
      right: [-0.42 - 0.2 * scare, 1.35 + 0.2 * scare, 0.35], hold: 1,
      leftFoot: [0.2 + 0.12 * scare, 0.05 * max(0, wobble), 0.28 * wobble, 0], rightFoot: [-0.2 - 0.12 * scare, 0.05 * max(0, -wobble), -0.28 * wobble, 0],
      lid: 0.1 * (1 - scare), smile: 1 - scare, oh: scare, brow: 0.2 + 0.8 * scare,
    },
    heart: 0,
  }
}

const TURNS = 3
function twirl(t) {
  const spin = smooth(0.45, 3, t)
  const crouch = smooth(0.1, 0.45, t) * (1 - smooth(0.5, 0.65, t)) + smooth(1.75, 1.85, t) * (1 - smooth(1.95, 2.3, t))
  const jump = max(0, 1 - ((t - 1.2) / 0.6) ** 2)
  const high = smooth(0.5, 0.8, t) * (1 - smooth(2.6, 3.2, t))
  return {
    her: {
      ...STAND, x: 0.55, z: 0.9, yaw: spin * TURNS * 2 * PI, up: jump * 1.05, squash: 1 - 0.24 * crouch + 0.2 * jump, nod: -0.25 * high,
      right: [-0.5 + 0.34 * high, 0.85 + 0.95 * high, 0.1], left: [0.5 - 0.34 * high, 0.85 + 0.95 * high, 0.1],
      leftFoot: [0.13, 0.1 * high, -0.1, 0.5 * high], rightFoot: [-0.1, 0.34 * high, -0.32 * high, 1.1 * high], lid: 0.2 + 0.75 * high, smile: 1.3, brow: 0.5,
    },
    him: {
      ...STAND, x: -0.4, z: -0.55, yaw: 0.3, pitch: -0.12 * high, look: 0.35, nod: -0.22 * jump - 0.05, gaze: [0.4, 0.5 * jump],
      right: [-0.45, 1.35, 0.35], left: [0.16, 1.2 + 0.03 * sin(t * 14), 0.5], squash: 1 + 0.06 * sin(t * 7), lid: 0, smile: 1 - 0.6 * high, oh: 0.7 * high, brow: 0.9 * high,
      leftFoot: [0.24, 0, 0.1, 0], rightFoot: [-0.24, 0, -0.1, 0],
    },
    heart: 0,
  }
}

/** She skates backwards and pulls him along. */
function pull(t) {
  const s = t * 4.8
  const shiver = sin(t * 17) * 0.05
  return {
    her: {
      ...STAND, x: 0.1, z: 1, yaw: PI, pitch: -0.2 + 0.05 * sin(s), roll: 0.13 * sin(s), squash: 1 + 0.05 * cos(s * 2), nod: 0.12, tilt: 0.15 * sin(s),
      left: [0.62, 1.1 + 0.1 * sin(s), 0.35], hold: 1, leftFoot: [0.24 + 0.14 * sin(s), 0, 0.2, 0], rightFoot: [-0.24 + 0.14 * sin(s), 0, 0.2, 0], smile: 1.3, lid: 0.35, brow: 0.1,
    },
    him: {
      ...STAND, x: -0.05, z: -0.7, pitch: 0.55 + shiver, roll: shiver, squash: 0.96, nod: -0.5, tilt: shiver * 3, gaze: [0, 0.4],
      right: [-0.62, 1.4, 0.2], hold: 1, leftFoot: [0.3 + shiver * 2, 0, -0.05 + shiver, 0], rightFoot: [-0.3 + shiver * 2, 0, 0.05 - shiver, 0],
      lid: 0, smile: 0.4, oh: 0.5, brow: 1,
    },
    heart: 0,
  }
}

function kiss(t) {
  const near = smooth(0.5, 1.7, t) * (1 - smooth(4.2, 4.7, t))
  const touch = smooth(1.5, 1.8, t) * (1 - smooth(4.1, 4.4, t))
  // They laugh about it afterwards.
  const laugh = smooth(4.4, 4.8, t) * sin(t * 20) * 0.04
  return {
    her: {
      ...STAND, x: 0.04, z: 0.8 - 0.12 * near, yaw: PI, up: 0.13 * near, pitch: 0.1 + 0.1 * near, squash: 1 + 0.08 * near + laugh, nod: -0.32 * near, tilt: 0.16 * near,
      left: [0.34, 1.05 + 0.1 * near, 0.45], hold: 1, leftFoot: [0.15, 0.5 * near, -0.5 * near, 1.5 * near], rightFoot: [-0.1, -0.13 * near, 0, 0.35 * near],
      lid: 0.15 + 0.85 * near, smile: 1 - 0.55 * touch, oh: 0, brow: 0.4 * near,
    },
    him: {
      ...STAND, x: -0.04, z: -0.8 + 0.12 * near, pitch: 0.1 + 0.12 * near, squash: 1 - 0.05 * near + laugh, nod: 0.38 * near, tilt: 0.14 * near,
      right: [-0.45, 1.3 + 0.1 * near, 0.4], hold: 1, leftFoot: [0.2, 0, -0.12, 0], rightFoot: [-0.2, 0, 0.12, 0],
      lid: 0.1 + 0.9 * near, smile: 1 - 0.55 * touch, brow: 0.7 * near,
    },
    heart: smooth(1.8, 2.3, t) * (1 - smooth(4.6, 5, t)),
  }
}

/** Each part of the dance: its start in seconds and the speed of the pair in metres per second. */
const PARTS = [
  { move: glide, from: 0, speed: 2.5 },
  { move: twirl, from: 9.2, speed: 1.9 },
  { move: pull, from: 12.8, speed: 1.6 },
  { move: kiss, from: 18, speed: 0.25 },
]
export const ROUND = 23.4
const FADE = 0.7

/** The poses of both, the speed and the size of the heart at a time in the dance. */
export function danceAt(time) {
  const round = Math.floor(time / ROUND)
  const t = time - round * ROUND
  const n = PARTS.findLastIndex((p) => p.from <= t)
  const part = PARTS[n]
  const next = PARTS[n + 1] ?? { ...PARTS[0], from: ROUND }
  const at = ({ move, from, speed }) => ({ ...move(max(0, t - from)), speed })
  const [a, b] = [at(part), at(next)]
  // After the twirl she has turned three times, and she must not turn back.
  if (n >= 1) b.her.yaw += TURNS * 2 * PI
  if (n >= 2) a.her.yaw += TURNS * 2 * PI
  // From the kiss she turns on to the front, and not back.
  if (n === 3) b.her.yaw += 2 * PI
  const k = smooth(next.from - FADE, next.from, t)
  const her = mix(a.her, b.her, k)
  her.yaw += round * (TURNS + 1) * 2 * PI
  return { her, him: mix(a.him, b.him, k), heart: a.heart + (b.heart - a.heart) * k, speed: a.speed + (b.speed - a.speed) * k }
}

/** Seconds from the slip until each of them stands again. She is faster and helps him. */
export const FALL = { her: 3.9, him: 5 }
const [SLIP, LAND] = [0.28, 0.85]

/** The pose of a fall. `hip` is the height of the hips of the doll that stands. */
export function fallAt(age, stands, hip) {
  const flail = sin(age * 34)
  const air = smooth(SLIP * 0.6, SLIP + 0.1, age)
  const up = max(0, 1 - ((age - 0.55) / 0.33) ** 2) * 0.85
  const down = smooth(SLIP + 0.1, LAND, age) * (1 - smooth(stands - 1.1, stands - 0.4, age))
  const since = age - LAND
  const bounce = since > 0 ? exp(-since * 5) * cos(since * 17) : 0
  const dizzy = smooth(LAND, LAND + 0.3, age) * (1 - smooth(stands - 1.3, stands - 0.9, age))
  const rise = smooth(stands - 1.2, stands - 0.8, age) * (1 - smooth(stands - 0.7, stands - 0.1, age))
  // The hips are a little above the ice when they sit.
  const drop = -(hip - 0.24) * down
  const onIce = (y) => y - drop
  const legs = air * down
  return {
    up: up + drop + max(0, bounce) * 0.16 * down, pitch: -0.5 * air * (1 - down) - 0.12 * down + 0.75 * rise, roll: 0.16 * sin(age * 3.1) * dizzy, twist: 0.2 * flail * (1 - air),
    squash: 1 - 0.4 * bounce * down + 0.16 * up, nod: -0.25 * (1 - down) + 0.1 * dizzy + 0.3 * rise, look: 0.4 * cos(age * 3.4) * dizzy, tilt: 0.32 * sin(age * 3.4) * dizzy,
    gaze: [cos(age * 6) * dizzy, sin(age * 6) * dizzy],
    right: [-0.75 + 0.15 * rise, 1.3 + 0.25 * flail * (1 - down) - 0.75 * down + 0.1 * rise, -0.15 * down + 0.4 * rise], left: [0.75 - 0.15 * rise, 1.3 - 0.25 * flail * (1 - down) - 0.75 * down + 0.1 * rise, -0.15 * down + 0.4 * rise],
    hold: 0,
    rightFoot: [-0.2 - 0.16 * legs, onIce(0.1 * legs) + 0.35 * up, 0.62 * air * (1 - rise) + 0.16 * down, -0.9 * air * (1 - rise)], leftFoot: [0.2 + 0.2 * legs, onIce(0.1 * legs) + 0.45 * up, 0.55 * air * (1 - rise) + 0.2 * down, -0.9 * air * (1 - rise)],
    lid: 0.35 * dizzy, smile: 0.7 * dizzy * abs(sin(age)), oh: 1 - 0.75 * dizzy, brow: 1 - 0.6 * dizzy, dizzy,
  }
}
