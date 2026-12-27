import { DISTRICTS, shareOf } from './districts.js'

/** Seconds after the pull of the rope: the first stroke of the bell starts the wave, and it has passed the whole district at the end. */
const WAVE = { start: 0.5, end: 5.4, reach: 185 }
/** Above 1 the wave is slow at first, so that the first houses light up one by one. */
const GROWS = 1.12
/** The last thing of the district lights up from its foot to its top. */
const CLIMB = { start: 4.3, end: 6.2 }
/** Seconds after the pull when the star of the tree lights up, and when all of it is over. */
export const STAR = 6.4
export const DONE = 7.6
/** The reach of a district that is awake, in metres. It is more than any place needs. */
const AWAKE = 9999
/** Seconds for the choices in the menu. */
const FADE = 1.6
/** The name for the rest of the town in the kept value. */
const REST = 'rest'

const part = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)))

/** Metres from the start of the wave to its front. */
export const reachAt = (t) => WAVE.reach * part(t, WAVE.start, WAVE.end) ** GROWS
/** Seconds after the pull when the wave comes to a place at this distance from its start, in metres. */
export const timeAt = (metres) => WAVE.start + (WAVE.end - WAVE.start) * (metres / WAVE.reach) ** (1 / GROWS)
/** How much of the tree is lit, from 0 to 1. */
export const climbAt = (t) => part(t, CLIMB.start, CLIMB.end)
/** Seconds after the pull when a share of the tree is lit. */
export const climbTimeAt = (share) => CLIMB.start + (CLIMB.end - CLIMB.start) * share

/** Reads the names of what is awake. A value of another version counts as none. */
function namesIn(text) {
  try {
    const names = JSON.parse(text)
    return Array.isArray(names) ? names : []
  } catch { return [] }
}

/** Which parts of the town are awake. `kept` has read() and write(text), see ui/choice.js. */
export class Wake {
  /** The districts with their state: `reach` of the wave in metres, `climb` and `star` of the tree, and `hold`, which falls to 0 when it freezes again. */
  districts
  /** How much the rest of the town is awake, from 0 to 1. */
  rest = 0
  /** Seconds since the pull of the rope, or null without a wave. */
  time = null
  #goal
  #listeners = {}

  constructor(kept, districts = DISTRICTS) {
    this.kept = kept
    const names = new Set(namesIn(kept.read()))
    this.districts = districts.map((district) => ({ district, isAwake: names.has(district.id) }))
    for (const state of this.districts) this.#show(state, state.isAwake)
    this.#goal = this.rest = names.has(REST) ? 1 : 0
  }

  /** `event` is 'ring', 'done' or 'change', the last one for the choices in the menu. */
  on(event, run) {
    (this.#listeners[event] ??= []).push(run)
  }

  #tell(event) {
    for (const run of this.#listeners[event] ?? []) run()
  }

  #show(state, isAwake) {
    Object.assign(state, isAwake ? { reach: AWAKE, climb: 1, star: 1, hold: 1 } : { reach: 0, climb: 0, star: 0, hold: 0 })
  }

  #keep() {
    const names = this.districts.filter(({ isAwake }) => isAwake).map(({ district }) => district.id)
    this.kept.write(JSON.stringify(this.#goal ? [...names, REST] : names))
  }

  /** The square is the only district with a bell. */
  get canRing() {
    return !this.districts[0].isAwake && this.time === null
  }

  get isAllAwake() {
    return this.#goal === 1
  }

  /** Whether a place wakes with the bell. */
  belongs(x, z) {
    return this.districts.some(({ district }) => shareOf(district, x, z) > 0.5)
  }

  get reach() {
    return this.districts[0].reach
  }

  /** Starts the wave. Returns false when the square is awake or wakes up now. */
  ring() {
    if (!this.canRing) return false
    const [square] = this.districts
    Object.assign(square, { isAwake: true, reach: 0, climb: 0, star: 0, hold: 1 })
    this.time = 0
    this.#keep()
    this.#tell('ring')
    return true
  }

  wakeAll() {
    this.time = null
    for (const state of this.districts) {
      if (!state.isAwake) Object.assign(state, { reach: AWAKE, climb: 1, star: 1, hold: 0 })
      else this.#show(state, true)
      state.isAwake = true
    }
    this.#goal = 1
    this.#keep()
    this.#tell('change')
  }

  freeze() {
    this.time = null
    for (const state of this.districts) state.isAwake = false
    this.#goal = 0
    this.#keep()
    this.#tell('change')
  }

  update(dt) {
    const step = dt / FADE
    this.rest += Math.max(-step, Math.min(step, this.#goal - this.rest))
    for (const state of this.districts) if (this.time === null) state.hold = Math.max(0, Math.min(1, state.hold + (state.isAwake ? step : -step)))
    if (this.time === null) return
    this.time += dt
    const [square] = this.districts
    const isDone = this.time >= DONE
    Object.assign(square, { reach: isDone ? AWAKE : reachAt(this.time), climb: climbAt(this.time), star: part(this.time, STAR - 0.15, STAR) })
    if (!isDone) return
    this.time = null
    this.#tell('done')
  }

  /** How much a place is awake, from 0 to 1. shader.js has the same formula. */
  shareAt(x, z) {
    let share = this.rest
    for (const { district, reach, hold } of this.districts) {
      if (!hold || Math.hypot(x - district.from[0], z - district.from[1]) > reach) continue
      share = Math.max(share, shareOf(district, x, z) * hold)
    }
    return share
  }

  /** True where people and animals move. */
  isAwake(x, z) {
    return this.shareAt(x, z) > 0.5
  }
}
