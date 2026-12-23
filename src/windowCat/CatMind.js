const { sin, cos, min, max, abs, hypot, atan2, exp, PI } = Math
const clamp = (v, low, high) => max(low, min(high, v))

/** The cat notices a walker at the first distance and loses interest at the second one, in metres. */
const [NOTICE, FORGET] = [7.5, 9.5]
/** The farthest turn of the head to a side, down and up, in radians. The eyes turn a little more. */
const [ASIDE, DOWN, UP, EYES] = [1.2, 0.5, 0.45, 0.3]
/** How fast the head follows, per second. A calm cat is slower. */
const [ALERT, CALM] = [5, 1.6]
const BREATH = 2.9
const BLINK = 0.24
/** A cat that trusts somebody closes its eyes slowly. */
const SLOW_BLINK = 1.7

/**
 * What the cat does. `pose` has angles in radians: yaw to its left, pitch down, the ears, the four joints of the tail and the eyes.
 * `lids` is 0 for open eyes and 1 for closed ones, and `breath` goes from 0 to 1.
 */
export class CatMind {
  pose = { yaw: 0.2, pitch: 0.1, roll: 0, gaze: [0, 0], lids: 0.2, earL: 0, earR: 0, tail: [0, 0, 0, 0], breath: 0 }
  sees = false
  time = 0
  speed = [0, 0]
  idle = { yaw: 0.2, pitch: 0.12, until: 0 }
  blink = { at: 2, length: BLINK }
  twitch = { at: 3, side: 'earL' }
  flick = { at: 1.5, power: 1 }

  constructor(random) {
    this.random = random
  }

  /** `eyes` is the place of the eyes of the player from the head of the cat, in the directions of its body. */
  update(dt, eyes) {
    const { pose, random } = this
    this.time += dt
    const away = hypot(...eyes)
    this.sees = away < (this.sees ? FORGET : NOTICE)
    if (!this.sees && this.time > this.idle.until) {
      Object.assign(this.idle, { yaw: random.range(-0.7, 0.7), pitch: random.range(0, 0.3), until: this.time + random.range(3, 9) })
    }
    const wanted = this.sees ? { yaw: atan2(eyes[0], eyes[2]), pitch: atan2(-eyes[1], hypot(eyes[0], eyes[2])) } : this.idle
    const goal = { yaw: clamp(wanted.yaw, -ASIDE, ASIDE), pitch: clamp(wanted.pitch, -UP, DOWN) }
    this.#follow(dt, 'yaw', 0, goal.yaw)
    this.#follow(dt, 'pitch', 1, goal.pitch)
    // A head that turns far also leans a little.
    pose.roll = -pose.yaw * 0.12
    // The eyes are faster than the head.
    pose.gaze = [clamp(wanted.yaw - pose.yaw, -EYES, EYES), clamp(wanted.pitch - pose.pitch, -EYES, EYES)]
    pose.breath = 0.5 - 0.5 * cos((this.time / BREATH) * PI * 2)
    this.#moveLids(dt)
    this.#moveEars(dt, wanted)
    this.#moveTail()
    return pose
  }

  #follow(dt, name, i, goal) {
    const rate = this.sees ? ALERT : CALM
    // A spring without overshoot.
    const [x, v] = [this.pose[name] - goal, this.speed[i]]
    const fade = exp(-rate * dt)
    const push = (v + rate * x) * dt
    this.pose[name] = goal + (x + push) * fade
    this.speed[i] = (v - rate * push) * fade
  }

  #moveLids(dt) {
    const { blink, random, pose } = this
    const since = this.time - blink.at
    if (since > blink.length) {
      const isSlow = random() < 0.35
      Object.assign(blink, { at: this.time + random.range(2.5, 7), length: isSlow ? SLOW_BLINK : BLINK })
    }
    const closed = since > 0 && since < blink.length ? sin((since / blink.length) * PI) ** 0.7 : 0
    this.rest = (this.rest ?? 0.2) + ((this.sees ? 0.05 : 0.38) - (this.rest ?? 0.2)) * min(1, dt * 1.5)
    pose.lids = max(this.rest, closed)
  }

  #moveEars(dt, wanted) {
    const { twitch, random, pose } = this
    const since = this.time - twitch.at
    if (since > 0.3) Object.assign(twitch, { at: this.time + random.range(2, 8), side: random() < 0.5 ? 'earL' : 'earR' })
    for (const [name, sign] of [['earL', 1], ['earR', -1]]) {
      const towards = clamp((wanted.yaw - pose.yaw) * 0.5, -0.35, 0.35)
      const shake = name === twitch.side && since > 0 && since < 0.3 ? sin((since / 0.3) * PI * 3) * 0.35 : 0
      pose[name] += (towards + sign * 0.06 + shake - pose[name]) * min(1, dt * 18)
    }
  }

  /** The tip of the tail moves in short waves with pauses. */
  #moveTail() {
    const { flick, random, pose } = this
    const since = this.time - flick.at
    const length = 1.6
    if (since > length) Object.assign(flick, { at: this.time + random.range(0.4, 4), power: random.range(0.4, this.sees ? 1.2 : 0.8) })
    const wave = since > 0 && since < length ? sin((since / length) * PI) * flick.power : 0
    // The base lies still, or the tail would go through the paws.
    pose.tail = [0.03, 0.09, 0.22, 0.42].map((most, i) => most * wave * max(-0.35, sin(since * 5.5 - i * 0.7)))
  }
}
