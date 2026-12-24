/** The walk has four beats: left hind, left fore, right hind, right fore. A foot begins its stride at this share of the cycle. */
export const FEET = [
  { name: 'hindL', isFore: false, side: -1, beat: 0 },
  { name: 'foreL', isFore: true, side: -1, beat: 0.25 },
  { name: 'hindR', isFore: false, side: 1, beat: 0.5 },
  { name: 'foreR', isFore: true, side: 1, beat: 0.75 },
]
/** The share of the cycle in which a foot is on the ground. Always two or three feet carry the animal. */
export const DUTY = 0.62
/** Below this speed an animal ends its steps and stands, in m/s. */
const STANDS = 0.12

/** How far a foot is from its place. An animal that turns also has feet `out` to the side. */
const farOf = ({ ahead, out = 0 }) => Math.hypot(ahead, out)

/** From `a` to `b` with the speed `m` at both ends, so that a foot meets the ground without sliding. */
function glide(a, b, m, s) {
  const [s2, s3] = [s * s, s * s * s]
  return (2 * s3 - 3 * s2 + 1) * a + (s3 - 2 * s2 + s) * m + (3 * s2 - 2 * s3) * b + (s3 - s2) * m
}

/**
 * Where the four feet are. A foot is { ahead, lift, swing }: `ahead` is its distance before its place under the standing animal,
 * `lift` its height, and `swing` goes from 0 to 1 in the air and is null on the ground. A foot on the ground does not slide.
 *
 * `gait` has the sizes of the animal, in metres and seconds: `stride` is its way in one cycle, at no speed and more for each m/s.
 * `step` is the time of a step in place, and `smallest` the smallest one that a standing animal makes. The fore feet work `fore`
 * before their place under the shoulder, and `lift` { fore, hind } is the height of the steps. `hurry` from 0 to 1 makes the first steps
 * shorter, because a foot that waits for its first step gets far behind a small animal. `begin` is the part of the cycle with which
 * a walk starts.
 */
export class Feet {
  cycle = 0
  feet = FEET.map((foot) => ({ ...foot, ahead: 0, lift: 0, swing: null, size: 1, goal: null }))
  /** The feet that met the ground in the last update. */
  landed = []

  constructor(gait) {
    this.gait = gait
  }

  update(way, dt) {
    const speed = dt > 0 ? way / dt : 0
    this.landed = []
    if (speed > STANDS) this.#walk(way, dt, speed)
    else this.#stand(way, dt)
    for (const foot of this.feet) {
      const s = foot.swing
      foot.lift = s === null ? 0 : (foot.isFore ? this.gait.lift.fore : this.gait.lift.hind) * foot.size * Math.sin(Math.PI * s ** 0.8) ** 1.2
    }
  }

  #walk(way, dt, speed) {
    const { stride: [short, longer], fore } = this.gait
    if (!this.isWalking) this.begun = 0
    const stride = (short + longer * speed) * (1 - (this.gait.hurry ?? 0) * Math.max(0, 1 - this.begun * 2))
    const more = way / stride
    // From a stand the left hind foot goes first.
    if (!this.isWalking) this.cycle = this.gait.begin
    this.isWalking = true
    for (const foot of this.feet) {
      const t = (this.cycle - foot.beat + 1) % 1
      if (t < DUTY) {
        // Only after a stop a foot can still be in the air here.
        if (foot.swing === null) foot.ahead -= way
        else this.#fly(foot, dt / 0.2, 'under', 0)
        continue
      }
      if (foot.swing === null) Object.assign(foot, { swing: 0, size: 1 })
      foot.size = Math.min(1, foot.size + dt * 3)
      // It lands when its part of the cycle ends, also when it began late.
      this.#fly(foot, more >= 1 - t ? 1 : ((1 - foot.swing) * more) / (1 - t), 'before', (DUTY * stride) / 2 + (foot.isFore ? fore : 0), -stride * (1 - DUTY))
    }
    this.cycle = (this.cycle + more) % 1
    this.begun = Math.min(1, this.begun + more)
  }

  /** The steps that have begun end under the body, and then one foot after the other goes to its place. */
  #stand(way, dt) {
    this.isWalking = false
    for (const foot of this.feet) {
      if (foot.swing === null) foot.ahead -= way
      else this.#fly(foot, dt / this.gait.step, 'under', 0)
    }
    if (this.feet.some(({ swing }) => swing !== null)) return
    const far = this.feet.reduce((a, b) => (farOf(b) > farOf(a) ? b : a))
    if (farOf(far) > this.gait.smallest) Object.assign(far, { swing: 0, size: Math.min(1, 0.35 + farOf(far)) })
  }

  /** Moves a foot in the air to its goal `to`. A step whose goal changes goes on from where the foot is now. */
  #fly(foot, more, goal, to, m = 0) {
    if (foot.goal !== goal) Object.assign(foot, { goal, from: foot.ahead, began: foot.swing })
    foot.swing = Math.min(1, foot.swing + more)
    const left = 1 - foot.began
    foot.ahead = glide(foot.from, to, m * left, left > 0 ? (foot.swing - foot.began) / left : 1)
    if (foot.swing < 1) return
    Object.assign(foot, { swing: null, goal: null })
    this.landed.push(foot)
  }
}
