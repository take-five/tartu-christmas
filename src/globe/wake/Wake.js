import { STAGES } from './stages.js'
import { WakeMap } from './WakeMap.js'

/** The reach of a wave that has passed everything, in metres. */
const PASSED = 9999
/** Seconds for the choices in the menu. */
const FADE = 1.6

/** Reads how many stages are awake. They wake in their order, so any other list is of another version of the page, and the story begins again. */
function countIn(text, stages) {
  try {
    const names = JSON.parse(text)
    return names.length <= stages.length && names.every((name, i) => name === stages[i].id) ? names.length : 0
  } catch { return 0 }
}

/** Which stages of the town are awake, and the wave that wakes the next one. `kept` has read() and write(text), see ui/choice.js. */
export class Wake {
  /** Seconds since the press, or null without a wave. */
  time = null
  /** The stage of the present or the last wave. */
  stage = null
  /** The front of the wave in metres, how far the town has changed from the map before to the map after, and how much of the tree and its star is lit. */
  reach = PASSED
  hold = 1
  climb = 0
  star = 0
  #awake
  #listeners = {}

  constructor(kept, stages = STAGES) {
    Object.assign(this, { kept, stages })
    this.map = new WakeMap(stages.map(({ district }) => district))
    this.#awake = new Set(stages.slice(0, countIn(kept.read(), stages)))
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
    const districts = this.stages.filter((stage) => this.has(stage)).map(({ district }) => district)
    this.map.change(districts)
    this.map.change(districts)
    Object.assign(this, { reach: PASSED, hold: 1 })
    this.climb = this.star = this.stages.some((stage) => stage.tree && this.has(stage)) ? 1 : 0
  }

  #change(stages, state) {
    // To ask for each place takes too long for the frame of a press. A town at rest needs no question.
    const isAtRest = this.time === null && this.hold === 1
    this.map.change(stages.map(({ district }) => district), isAtRest ? null : (x, z) => this.shareAt(x, z))
    this.#awake = new Set(stages)
    Object.assign(this, state)
    this.#keep()
  }

  has(stage) {
    return this.#awake.has(stage)
  }

  /** The stage that the player can wake now, or null during a wave and when all are awake. */
  get turn() {
    return this.time === null ? this.next : null
  }

  /** The first stage that sleeps, also during a wave. The light and the bird lead there while the wave still runs. */
  get next() {
    return this.stages.find((stage) => !this.has(stage)) ?? null
  }

  get isAllAwake() {
    return this.stages.every((stage) => this.has(stage))
  }

  /** True when nothing sleeps, also no place that still changes. The shaders then have nothing to compute. */
  get isOver() {
    return this.isAllAwake && this.time === null && this.hold === 1
  }

  /** Starts the wave of the next stage. Returns false when none can start. */
  ring() {
    const stage = this.turn
    if (!stage) return false
    this.#change([...this.#awake, stage], { stage, time: 0, reach: 0, hold: 1, ...(stage.tree && { climb: 0, star: 0 }) })
    this.tell('ring', stage)
    return true
  }

  wakeAll() {
    this.#change(this.stages, { time: null, reach: PASSED, hold: 0, climb: 1, star: 1 })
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
      this.#settle()
      this.tell('done', stage)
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
