import { FINALE, STAGES } from './stages.js'
import { WakeMap } from './WakeMap.js'

/** The reach of a wave that has passed everything, in metres. */
const PASSED = 9999
/** Seconds for the choices in the menu. */
const FADE = 1.6

/** Reads which stages are awake, in the order in which they woke. Names of another version of the page do not count. */
function read(text, stages) {
  try {
    return JSON.parse(text).map((name) => stages.find(({ id }) => id === name)).filter(Boolean)
  } catch { return [] }
}

/** Which stages of the town are awake, and the wave that wakes one more. The player can wake them in any order, and after the last one the finale wakes all the rest. `kept` has read() and write(text), see ui/choice.js. */
export class Wake {
  /** Seconds since the press, or null without a wave. */
  time = null
  /** The stage of the present or the last wave, or FINALE. */
  stage = null
  /** The front of the wave in metres, how far the town has changed from the map before to the map after, and how much of the tree and its star is lit. */
  reach = PASSED
  hold = 1
  climb = 0
  star = 0
  #awake
  /** Whether the finale has started. Then no place sleeps, also those that belong to no stage. */
  hasFinale = false
  #listeners = {}

  constructor(kept, stages = STAGES) {
    Object.assign(this, { kept, stages })
    this.map = new WakeMap([...stages, FINALE].map(({ district }) => district))
    this.#awake = new Set(read(kept.read(), stages))
    this.hasFinale = this.isAllAwake
    this.#settle()
  }

  /** `event` is 'ring' or 'done', both with the stage, 'change' for the choices in the menu, or 'sound'. */
  on(event, run) {
    (this.#listeners[event] ??= []).push(run)
  }

  /** Tells those who listen. `what` is the stage, or for 'sound' a small sound { name, x, y, z, gain, rate } of a place that is awake. */
  tell(event, what) {
    for (const run of this.#listeners[event] ?? []) run(what)
  }

  #keep() {
    this.kept.write(JSON.stringify([...this.#awake].map(({ id }) => id)))
  }

  /** Nothing changes any more. */
  #settle() {
    this.map.change(this.#districts)
    this.map.change(this.#districts)
    Object.assign(this, { reach: PASSED, hold: 1 })
    this.climb = this.star = this.stages.some((stage) => stage.tree && this.has(stage)) ? 1 : 0
  }

  get #districts() {
    return this.hasFinale ? [FINALE.district] : [...this.#awake].map(({ district }) => district)
  }

  #change(stages, state) {
    // To ask for each place takes too long for the frame of a press. A town at rest needs no question.
    const isAtRest = this.time === null && this.hold === 1
    const now = isAtRest ? null : (x, z) => this.shareAt(x, z)
    this.#awake = new Set(stages)
    this.hasFinale = state.hasFinale ?? false
    this.map.change(this.#districts, now)
    Object.assign(this, state)
    this.#keep()
  }

  has(stage) {
    return this.#awake.has(stage)
  }

  /** The stages that sleep, in the order of the way. */
  get asleep() {
    return this.stages.filter((stage) => !this.has(stage))
  }

  /** The stage that woke last, or null. */
  get last() {
    return [...this.#awake].at(-1) ?? null
  }

  get isAllAwake() {
    return this.stages.every((stage) => this.has(stage))
  }

  /** True when nothing sleeps, also no place that still changes. The shaders then have nothing to compute. */
  get isOver() {
    return this.hasFinale && this.time === null && this.hold === 1
  }

  /** Starts the wave of a stage. Returns false when it is awake or another wave runs. */
  ring(stage) {
    if (!stage || this.time !== null || this.has(stage)) return false
    // The great bell as the last one starts the finale at once.
    if (stage.id === FINALE.place && this.asleep.length === 1) this.#start(FINALE, [...this.#awake, stage])
    else this.#start(stage, [...this.#awake, stage])
    return true
  }

  #start(stage, awake) {
    this.#change(awake, { stage, time: 0, reach: 0, hold: 1, hasFinale: stage === FINALE, ...(stage.tree && { climb: 0, star: 0 }) })
    this.tell('ring', stage)
  }

  wakeAll() {
    this.#change(this.stages, { time: null, reach: PASSED, hold: 0, climb: 1, star: 1, hasFinale: true })
    this.tell('change')
  }

  freeze() {
    this.#change([], { time: null, reach: PASSED, hold: 0 })
    this.tell('change')
  }

  update(dt) {
    if (this.hold < 1) {
      this.hold = Math.min(1, this.hold + dt / FADE)
      if (this.hold === 1) this.#settle()
    }
    if (this.time === null) return
    this.time += dt
    const { time, stage } = this
    if (time >= stage.wave.done) {
      this.time = null
      // All that sleeps has woken, so the finale needs no settled map before it.
      const isLast = this.isAllAwake && !this.hasFinale
      if (!isLast) this.#settle()
      this.tell('done', stage)
      if (isLast) this.#start(FINALE, [...this.#awake])
      return
    }
    this.reach = stage.wave.reachAt(time)
    if (stage.tree) Object.assign(this, { climb: stage.tree.climbAt(time), star: stage.tree.starAt(time) })
  }

  /** How much a place is awake, from 0 to 1. shader.js has the same formula. */
  shareAt(x, z) {
    const [before, after] = [this.map.before(x, z), this.map.after(x, z)]
    const from = this.stage?.district.from
    const isPassed = this.reach === PASSED || Math.hypot(x - from[0], z - from[1]) <= this.reach
    return isPassed ? before + (after - before) * this.hold : before
  }

  /** True where people and animals move. */
  isAwake(x, z) {
    return this.shareAt(x, z) > 0.5
  }

  /** Whether a place is in a district with an edge, where the lamps are dark at first. */
  belongs(x, z) {
    return this.map.dark(x, z) > 0.5
  }

  /** Whether the present wave wakes a place. */
  wakes(x, z) {
    return this.map.after(x, z) - this.map.before(x, z) > 0.5
  }
}
