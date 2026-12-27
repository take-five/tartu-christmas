import { Channel } from '../../sound/Channel.js'
import { hear } from '../../sound/ear.js'
import { pause } from '../../render/loading.js'
import { rng } from '../../random.js'
import { GREAT_BELL, LANTERN, SQUARE } from './districts.js'
import { castBell, castGlass } from './ringing.js'
import { GREAT_BELL_SWING, TOWN_BELL } from './swing.js'

/** Where the sound of each stage comes from. The bells are loud in the whole district. */
const PLACES = {
  square: { x: SQUARE.from[0] - 9, y: 35, z: SQUARE.from[1] + 3, near: 60, reach: 700 },
  river: { x: LANTERN[0], y: 0, z: LANTERN[1], near: 14, reach: 160 },
  rest: { x: GREAT_BELL[0], y: 31, z: GREAT_BELL[1], near: 40, reach: 900 },
}
/** The samples that the page makes: the bell of the town hall, the great bell, and a glass bar. */
const CASTS = { bell: (rate) => castBell(rate), great: (rate) => castBell(rate, { note: 156, seconds: 11 }), glass: (rate) => castGlass(rate) }
/** Notes without half tones, so any two of them sound well together. As shares of 1000 Hz. */
const SCALE = [0, 2, 4, 7, 9]
const noteAt = (step) => 0.415 * 2 ** ((SCALE[step % 5] + 12 * Math.floor(step / 5)) / 12)

/** What the player hears when a part of the town wakes. The notes are made in code and planned at the press. */
export class WakeSound {
  #made = {}
  #channels = {}
  scores = { square: this.#square, river: this.#river, rest: this.#rest }

  constructor({ context, sounds, world }, wake) {
    Object.assign(this, { context, noise: sounds.get('noise') })
    this.output = new GainNode(context)
    this.output.connect(world)
    for (const id of Object.keys(PLACES)) this.#channels[id] = new Channel(context, this.output)
    this.#cast()
    wake.on('ring', ({ id }) => this.#play(id))
    wake.on('change', () => this.#hush())
  }

  /** Each tone of a bell takes some milliseconds, so each one has a task of its own. */
  async #cast() {
    const { context, context: { sampleRate } } = this
    for (const [name, start] of Object.entries(CASTS)) {
      const steps = start(sampleRate)
      let step = steps.next()
      for (; !step.done; step = steps.next()) await pause()
      const buffer = context.createBuffer(1, step.value.length, sampleRate)
      buffer.copyToChannel(step.value, 0)
      this.#made[name] = buffer
    }
  }

  #note(name, when, gain, output, { rate = 1, pan = 0 } = {}) {
    if (!this.#made[name]) return
    const source = new AudioBufferSourceNode(this.context, { buffer: this.#made[name], playbackRate: rate })
    const level = new GainNode(this.context, { gain })
    source.connect(level).connect(new StereoPannerNode(this.context, { pan })).connect(output)
    source.start(when)
  }

  /** Glass notes that rise from the step `low` to `high` of the scale between two times. */
  #rise(now, [from, to], [low, high], count, random, loud = 0.05) {
    for (let k = 0; k < count; k++) {
      const t = k / (count - 1)
      this.#note('glass', now + from + (to - from) * t + random.range(-0.05, 0.05), loud * random.range(0.5, 1), this.output, { rate: noteAt(Math.floor(low + (high - low) * t) + Math.floor(random() * 3)), pan: random.range(-0.8, 0.8) })
    }
  }

  #chord(when, steps, loud) {
    for (const step of steps) this.#note('glass', when + step * 0.02, loud, this.output, { rate: noteAt(step), pan: (step - 8) / 12 })
  }

  #play(id) {
    // Sounds that are planned while the audio stands still would all come later.
    if (this.context.state !== 'running') return
    const now = this.context.currentTime + 0.02
    this.output.gain.cancelScheduledValues(0)
    this.output.gain.setValueAtTime(1, now)
    this.scores[id]?.call(this, now, rng(415), this.#channels[id].input)
  }

  /** The bell of the town hall, notes that rise with the wave, icicles that break, and a chord for the star. */
  #square(now, random, place) {
    for (const { at, strength } of TOWN_BELL.strokes) this.#note('bell', now + at, 0.6 * strength, place)
    this.#rise(now, [0.9, 6.1], [0, 11], 34, random)
    for (let k = 0; k < 14; k++) this.#note('glass', now + 1.2 + random() * 5.5, 0.035 * random.range(0.4, 1), this.output, { rate: random.range(3.2, 5.5), pan: random.range(-0.9, 0.9) })
    this.#chord(now + 6.4, [5, 7, 10, 12], 0.09)
    this.#air(now, { from: 0.4, top: 2, to: 6, tones: [300, 2400], loud: 0.12 })
  }

  /** The flame leaps up, each lamp of the bridge has a note, and low glass hums below the ice. */
  #river(now, random, place) {
    this.#air(now, { from: 0.05, top: 0.35, to: 1.3, tones: [500, 1500], loud: 0.3, output: place })
    for (const step of [0, 2, 4]) this.#note('glass', now + 0.35 + step * 0.05, 0.16, place, { rate: noteAt(step + 3) })
    for (let k = 0; k < 14; k++) this.#note('glass', now + 1.1 + k * 0.19, 0.085, this.output, { rate: noteAt(3 + Math.floor(k * 0.7)), pan: -0.6 + k * 0.09 })
    this.#rise(now, [3.6, 6.6], [4, 13], 22, random, 0.04)
    for (let k = 0; k < 7; k++) this.#note('glass', now + 2 + k * 0.7, 0.2, this.output, { rate: noteAt(k % 3) * 0.25, pan: random.range(-0.5, 0.5) })
    this.#chord(now + 6.8, [3, 5, 7, 10], 0.09)
    this.#air(now, { from: 1, top: 3.5, to: 7, tones: [220, 1500], loud: 0.1 })
  }

  /** The great bell, the bells of the town that answer it one after another, and two long waves of glass. */
  #rest(now, random, place) {
    for (const { at, strength } of GREAT_BELL_SWING.strokes) this.#note('great', now + at, 0.85 * strength, place)
    for (const [at, rate, pan, loud] of [[3.1, 1, 0.5, 0.3], [4.4, 0.75, -0.5, 0.26], [5.3, 1.122, 0.1, 0.22], [6.1, 1, 0.5, 0.24], [7.2, 0.75, -0.5, 0.22], [8.0, 1.122, 0.1, 0.2], [8.8, 1.5, 0.6, 0.18], [9.7, 1, 0.5, 0.18], [10.9, 0.75, -0.5, 0.15]]) this.#note('bell', now + at, loud, this.output, { rate, pan })
    this.#rise(now, [1.2, 6], [0, 12], 40, random)
    this.#rise(now, [5, 11], [3, 15], 46, random, 0.045)
    this.#chord(now + 9.5, [0, 3, 5, 7, 10, 12, 15], 0.1)
    this.#chord(now + 12, [2, 5, 9, 12, 15], 0.06)
    this.#air(now, { from: 0.6, top: 4.5, to: 11, tones: [180, 2800], loud: 0.2 })
  }

  /** The wave itself: soft air that opens and closes. Times are seconds after the press, and `tones` in Hz. */
  #air(now, { from: opens, top, to: closes, tones, loud, output = this.output }) {
    const { context, noise: { buffer, loop: [from, to] } } = this
    const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopStart: from, loopEnd: to })
    const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: tones[0], Q: 0.8 })
    const level = new GainNode(context, { gain: 0 })
    filter.frequency.setValueAtTime(tones[0], now)
    filter.frequency.exponentialRampToValueAtTime(tones[1], now + closes * 0.75)
    level.gain.setValueAtTime(0, now + opens)
    level.gain.linearRampToValueAtTime(loud, now + top)
    level.gain.linearRampToValueAtTime(0, now + closes)
    source.connect(filter).connect(level).connect(output)
    source.start(now, from)
    source.stop(now + closes + 0.1)
  }

  /** Somebody froze the town again while a bell still rang. */
  #hush() {
    this.output.gain.setTargetAtTime(0, this.context.currentTime, 0.3)
  }

  update({ ear }) {
    for (const [id, place] of Object.entries(PLACES)) {
      const { gain, pan, cutoff } = hear(ear, place)
      this.#channels[id].set({ gain, pan, cutoff: Math.max(2500, cutoff) }, 0.2)
    }
  }
}
