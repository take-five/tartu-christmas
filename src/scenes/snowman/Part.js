/** Seconds in which a person goes from one pose to the next one. */
const FADE = 0.5
/** People turn at most this fast, in radians per second, and `faces` is stored this many times per second. */
const [TURNS, RATE] = [2.6, 30]
/** Walking speed in m/s. */
const PACE = { father: 0.85, mother: 0.8, girl: 0.75, boy: 0.65 }

const clamp = (v) => Math.max(0, Math.min(1, v))
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))
export const soft = (t) => t * t * (3 - 2 * t)
/** The direction from one place to another, as radians to the left of the direction `ahead`. */
export const towards = ([r0, a0], [r1, a1]) => Math.atan2(r0 - r1, a1 - a0)
const step = ([r, a], angle, size) => [r - Math.sin(angle) * size, a + Math.cos(angle) * size]

/**
 * What one member of the family does, as a list of acts one after the other. An act is { start, end, place(t), clips, share(t), clock(t) }, with
 * t in seconds since its start. A person can show two clips at a time, and `share` is the weight of the second one.
 */
export class Part {
  acts = []
  #turns = null

  constructor(who, at, faces) {
    Object.assign(this, { who, at, faces, time: 0 })
  }

  #add(seconds, act) {
    const { at, faces } = this
    const added = { start: this.time, end: this.time + seconds, place: () => ({ at, faces }), share: () => 0, clock: (t) => t, ...act }
    this.acts.push(added)
    this.time = added.end
    Object.assign(this, added.place(seconds))
    return this
  }

  /** Shows a clip at one place. With `then` it changes slowly to a second clip, and `away` moves the person back from their place meanwhile. */
  stay(clip, seconds, { then = clip, share = (t) => t / seconds, away = 0, clock = (t) => t } = {}) {
    const { at, faces } = this
    // The first clip is alone while the last act fades out.
    const part = (t) => (then === clip ? 0 : clamp(share(Math.max(0, t - FADE) * (seconds / (seconds - FADE)))))
    return this.#add(seconds, { clips: [clip, then], share: part, clock, place: (t) => ({ at: step(at, faces, -away * soft(clamp(t / seconds))), faces }) })
  }

  /** Keeps a pose until a time of the whole plan. */
  until(time, clip = 'idle_a') {
    if (time < this.time) throw new Error(`${this.who} is not ready at ${time.toFixed(1)} s, but at ${this.time.toFixed(1)} s`)
    return time > this.time ? this.stay(clip, time - this.time) : this
  }

  /** Turns to a place. */
  look(to, clip = 'idle_a', seconds = 0.7) {
    this.faces = towards(this.at, to)
    return this.stay(clip, seconds)
  }

  /** Walks over some places. With `clip` 'carryBall' the person has a ball in the hands. */
  go(places, clip = this.who === 'mother' ? 'walk_slow' : 'walk_a') {
    const line = [this.at, ...places]
    const ends = [0]
    for (let i = 1; i < line.length; i++) ends.push(ends[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]))
    const pace = PACE[this.who]
    const at = (t) => {
      const s = Math.min(ends.at(-1), t * pace)
      const i = Math.max(1, ends.findIndex((end) => end >= s))
      const share = (s - ends[i - 1]) / (ends[i] - ends[i - 1])
      return { at: [0, 1].map((k) => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * share), faces: towards(line[i - 1], line[i]) }
    }
    return this.#add(ends.at(-1) / pace, { clips: [clip, clip], place: at, walks: pace, rest: clip === 'carryBall' ? 'hold' : 'idle_a' })
  }

  /** Does something with a place of its own at each time. */
  move(seconds, act) {
    return this.#add(seconds, act)
  }

  /** A ball in the hands turns with the person, so everybody has to know the direction at each time without the steps before it. */
  #facesAt(time) {
    if (!this.#turns) {
      let now = this.#stateAt(0).faces
      this.#turns = Array.from({ length: Math.ceil(this.time * RATE) + 2 }, (_, i) => {
        const left = wrap(this.#stateAt(i / RATE).faces - now)
        return (now += Math.max(-TURNS / RATE, Math.min(TURNS / RATE, left)))
      })
    }
    const f = Math.min(this.#turns.length - 1.001, time * RATE)
    const [a, b] = [this.#turns[Math.floor(f)], this.#turns[Math.floor(f) + 1]]
    return a + (b - a) * (f % 1)
  }

  /** The person at a time: { at, faces, clips: [first, second], share, clocks: [seconds, seconds], walks, rest }. Call it when all acts are there. */
  when(time) {
    return { ...this.#stateAt(time), faces: this.#facesAt(time) }
  }

  #stateAt(time) {
    const { acts } = this
    const k = Math.max(0, acts.findLastIndex(({ start }) => start <= time))
    const act = acts[k]
    const t = Math.min(time, act.end) - act.start
    const more = Math.max(0, time - act.end)
    const { at, faces } = act.place(t)
    const clock = act.clock(t) + (act.walks ? 0 : more)
    const state = { at, faces, clips: act.clips, share: act.share(t), clocks: [clock, clock], walks: more ? 0 : act.walks ?? 0, rest: act.rest }
    const before = acts[k - 1]
    if (!before || t >= FADE || before.clips[1] === act.clips[0]) return state
    const old = before.clock(before.end - before.start)
    return { ...state, clips: [before.clips[1], act.clips[0]], share: soft(t / FADE), clocks: [old, clock] }
  }
}
